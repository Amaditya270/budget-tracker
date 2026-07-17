import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { merchantKey } from "@/lib/merchant";
import { getUserId } from "@/lib/currentUser";

const GENERIC = new Set(["other_expense", "other_income"]);

// GET /api/transactions/learn
// Builds a { merchantKey: category } map from past transactions so imports can
// auto-apply the categories the user previously chose for recurring payees.
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const txns = await Transaction.find({ userId })
    .select("note category updatedAt")
    .sort({ updatedAt: 1 })
    .lean();

  // For each merchant, tally categories; prefer non-generic, break ties by the
  // most recent categorization (later rows overwrite the "recent" pick).
  type Tally = { counts: Map<string, number>; recent: string };
  const groups = new Map<string, Tally>();

  for (const t of txns) {
    const key = merchantKey(t.note ?? "");
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { counts: new Map(), recent: t.category });
    const g = groups.get(key)!;
    g.counts.set(t.category, (g.counts.get(t.category) ?? 0) + 1);
    g.recent = t.category; // txns are sorted oldest → newest
  }

  const map: Record<string, string> = {};
  for (const [key, g] of groups) {
    const entries = [...g.counts.entries()];
    const nonGeneric = entries.filter(([c]) => !GENERIC.has(c));
    const pool = nonGeneric.length ? nonGeneric : entries;
    // Highest count wins; tie-break toward the most recent category.
    pool.sort((a, b) => b[1] - a[1] || (a[0] === g.recent ? -1 : b[0] === g.recent ? 1 : 0));
    map[key] = pool[0][0];
  }

  return NextResponse.json({ map });
}
