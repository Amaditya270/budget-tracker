import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { monthRange } from "@/lib/dates";
import { getUserId } from "@/lib/currentUser";

// GET /api/transactions?month=YYYY-MM  -> transactions for that month (newest first)
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const month = req.nextUrl.searchParams.get("month");
  const filter: Record<string, unknown> = { userId };
  if (month) {
    const { start, end } = monthRange(month);
    filter.date = { $gte: start, $lt: end };
  }

  const items = await Transaction.find(filter).sort({ date: -1, createdAt: -1 }).lean();
  return NextResponse.json({ items });
}

// POST /api/transactions  -> create a transaction
export async function POST(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const { type, amount, category, note, date } = body;
  const amt = Number(amount);
  if (type !== "expense" && type !== "income") {
    return NextResponse.json({ error: "type must be expense or income" }, { status: 400 });
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    return NextResponse.json({ error: "amount must be a positive number" }, { status: 400 });
  }
  if (!category) {
    return NextResponse.json({ error: "category is required" }, { status: 400 });
  }

  const created = await Transaction.create({
    userId,
    type,
    amount: amt,
    category,
    note: note ?? "",
    date: date ? new Date(date) : new Date(),
  });

  return NextResponse.json({ item: created }, { status: 201 });
}

// DELETE /api/transactions -> delete ALL of this user's transactions
export async function DELETE(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const res = await Transaction.deleteMany({ userId });
  return NextResponse.json({ deleted: res.deletedCount });
}
