import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { getUserId } from "@/lib/currentUser";

type IncomingRow = {
  type?: string;
  amount?: unknown;
  category?: string;
  note?: string;
  date?: string;
  importKey?: string;
};

// POST /api/transactions/import  { items: [...] }
// Bulk-inserts parsed rows, skipping any whose importKey already exists (so
// re-uploading the same statement never creates duplicates).
export async function POST(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const rows: IncomingRow[] = body?.items;
  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "No rows to import" }, { status: 400 });
  }

  // Which of these keys does this user already have?
  const incomingKeys = rows.map((r) => r.importKey).filter(Boolean) as string[];
  const existing = await Transaction.find({ userId, importKey: { $in: incomingKeys } })
    .select("importKey")
    .lean();
  const existingKeys = new Set(existing.map((e) => e.importKey));
  const seen = new Set<string>();

  const docs = [];
  let skipped = 0;
  let duplicates = 0;
  for (const r of rows) {
    const amt = Number(r.amount);
    const type = r.type === "income" ? "income" : "expense";
    const date = r.date ? new Date(r.date) : new Date();
    if (!Number.isFinite(amt) || amt <= 0 || !r.category || isNaN(date.getTime())) {
      skipped++;
      continue;
    }
    // Skip anything already imported (in DB or earlier in this same batch).
    if (r.importKey) {
      if (existingKeys.has(r.importKey) || seen.has(r.importKey)) {
        duplicates++;
        continue;
      }
      seen.add(r.importKey);
    }
    docs.push({ userId, type, amount: amt, category: r.category, note: r.note ?? "", date, importKey: r.importKey ?? null });
  }

  const inserted = docs.length ? (await Transaction.insertMany(docs)).length : 0;
  return NextResponse.json({ inserted, skipped, duplicates }, { status: 201 });
}
