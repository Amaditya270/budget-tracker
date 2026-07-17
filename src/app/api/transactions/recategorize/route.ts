import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { getUserId } from "@/lib/currentUser";
import { merchantKey } from "@/lib/merchant";

// POST /api/transactions/recategorize  { merchantKey, category }
// Reassigns every one of this user's transactions belonging to a merchant to a
// new category. Future imports learn from this automatically.
export async function POST(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { merchantKey: key, category } = await req.json().catch(() => ({}));
  if (!key || !category) {
    return NextResponse.json({ error: "merchantKey and category are required" }, { status: 400 });
  }

  const txns = await Transaction.find({ userId }).select("note").lean();
  const ids = txns.filter((t) => merchantKey(t.note ?? "") === key).map((t) => t._id);
  if (ids.length === 0) return NextResponse.json({ updated: 0 });

  const res = await Transaction.updateMany({ _id: { $in: ids }, userId }, { category });
  return NextResponse.json({ updated: res.modifiedCount });
}
