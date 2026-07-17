import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { getUserId } from "@/lib/currentUser";
import { merchantKey, merchantName } from "@/lib/merchant";

// GET /api/transactions/merchants — expense transactions grouped by merchant,
// so the user can categorize a whole payee at once (biggest spend first).
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const txns = await Transaction.find({ userId, type: "expense" }).select("note category amount").lean();

  type Group = { key: string; name: string; count: number; total: number; cats: Map<string, number> };
  const groups = new Map<string, Group>();
  for (const t of txns) {
    const key = merchantKey(t.note ?? "");
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { key, name: merchantName(t.note ?? ""), count: 0, total: 0, cats: new Map() });
    const g = groups.get(key)!;
    g.count++;
    g.total += t.amount;
    g.cats.set(t.category, (g.cats.get(t.category) ?? 0) + 1);
  }

  const items = [...groups.values()]
    .map((g) => {
      const currentCategory = [...g.cats.entries()].sort((a, b) => b[1] - a[1])[0][0];
      return { key: g.key, name: g.name, count: g.count, total: g.total, currentCategory };
    })
    .sort((a, b) => b.total - a.total);

  return NextResponse.json({ items });
}
