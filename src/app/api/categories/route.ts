import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Category } from "@/lib/models/Category";
import { getUserId } from "@/lib/currentUser";

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

// GET /api/categories -> this user's custom categories
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const items = await Category.find({ userId }).sort({ createdAt: 1 }).lean();
  return NextResponse.json({ items });
}

// PATCH /api/categories  { key, group } -> reclassify a custom category
export async function PATCH(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { key, group } = await req.json().catch(() => ({}));
  if (!key || !["need", "want", "transfer"].includes(group)) {
    return NextResponse.json({ error: "key and a valid group are required" }, { status: 400 });
  }
  const item = await Category.findOneAndUpdate({ userId, key }, { group }, { new: true }).lean();
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item });
}

// POST /api/categories -> create a custom category
export async function POST(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const label = (body.label ?? "").trim();
  const type = body.type === "income" ? "income" : "expense";
  const group = ["need", "want", "transfer"].includes(body.group) ? body.group : "want";
  if (!label) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const base = slugify(label) || "category";
  const key = `custom_${base}_${type}`;

  const existing = await Category.findOne({ userId, key }).lean();
  if (existing) return NextResponse.json({ item: existing });

  const item = await Category.create({
    userId,
    key,
    label,
    type,
    group,
    icon: body.icon || "🏷️",
    color: body.color || "#64748b",
  });
  return NextResponse.json({ item }, { status: 201 });
}
