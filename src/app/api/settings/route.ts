import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Settings } from "@/lib/models/Settings";
import { getUserId } from "@/lib/currentUser";

// GET /api/settings
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const s =
    (await Settings.findOne({ userId }).lean()) ||
    (await Settings.create({ userId })).toObject();
  return NextResponse.json({
    emergencyFund: s.emergencyFund ?? 0,
    currentBalance: s.currentBalance ?? 0,
  });
}

// PUT /api/settings  { emergencyFund?, currentBalance? }
export async function PUT(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const update: Record<string, number> = {};
  if (body.emergencyFund !== undefined) update.emergencyFund = Math.max(0, Number(body.emergencyFund) || 0);
  if (body.currentBalance !== undefined) update.currentBalance = Math.max(0, Number(body.currentBalance) || 0);

  const s = await Settings.findOneAndUpdate({ userId }, update, { new: true, upsert: true }).lean();
  return NextResponse.json({
    emergencyFund: s?.emergencyFund ?? 0,
    currentBalance: s?.currentBalance ?? 0,
  });
}
