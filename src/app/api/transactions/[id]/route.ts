import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { getUserId } from "@/lib/currentUser";

// PATCH /api/transactions/:id  -> update fields (only if owned by the user)
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));

  const update: Record<string, unknown> = {};
  if (body.type === "expense" || body.type === "income") update.type = body.type;
  if (body.amount !== undefined) {
    const amt = Number(body.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return NextResponse.json({ error: "amount must be a positive number" }, { status: 400 });
    }
    update.amount = amt;
  }
  if (body.category !== undefined) update.category = body.category;
  if (body.note !== undefined) update.note = body.note;
  if (body.date !== undefined) update.date = new Date(body.date);

  const item = await Transaction.findOneAndUpdate({ _id: id, userId }, update, { new: true }).lean();
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item });
}

// DELETE /api/transactions/:id
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const deleted = await Transaction.findOneAndDelete({ _id: id, userId }).lean();
  if (!deleted) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
