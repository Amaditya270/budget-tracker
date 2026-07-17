import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { Category } from "@/lib/models/Category";
import { Settings } from "@/lib/models/Settings";
import { buildAnalytics, AnTxn } from "@/lib/analytics";
import { ALL_CATEGORIES } from "@/lib/categories";
import { merchantKey, merchantName } from "@/lib/merchant";
import { getUserId } from "@/lib/currentUser";

// GET /api/analytics — full financial-coach analysis over all history.
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [txns, customCats, settingsDoc] = await Promise.all([
    Transaction.find({ userId }).select("type amount category note date").sort({ date: 1 }).lean(),
    Category.find({ userId }).select("key label group").lean(),
    Settings.findOne({ userId }).lean(),
  ]);

  // Category label resolver (built-in + custom).
  const labels = new Map<string, string>();
  for (const c of ALL_CATEGORIES) labels.set(c.key, c.label);
  for (const c of customCats) labels.set(c.key, c.label);
  const metaLabel = (key: string) => labels.get(key) ?? key;

  // Exclude transfer categories (savings/investment/self-transfer) from the
  // analysis — they're not spending.
  const builtinTransfer = ALL_CATEGORIES.filter((c) => c.group === "transfer").map((c) => c.key);
  const transferKeys = new Set([...builtinTransfer, ...customCats.filter((c) => c.group === "transfer").map((c) => c.key)]);

  const anTxns: AnTxn[] = txns
    .filter((t) => !(t.type === "expense" && transferKeys.has(t.category)))
    .map((t) => ({
      type: t.type,
      amount: t.amount,
      category: t.category,
      note: t.note ?? "",
      date: new Date(t.date).toISOString(),
    }));

  const settings = {
    emergencyFund: settingsDoc?.emergencyFund ?? 0,
    currentBalance: settingsDoc?.currentBalance ?? 0,
  };

  const analytics = buildAnalytics(anTxns, settings, new Date(), metaLabel, merchantKey, merchantName);

  // Investments & savings — money moved to your own assets (transfer group).
  const invTxns = txns.filter((t) => t.type === "expense" && transferKeys.has(t.category));
  const invTotal = invTxns.reduce((a, t) => a + t.amount, 0);
  const invMonths = new Set(invTxns.map((t) => new Date(t.date).toISOString().slice(0, 7)));
  const destMap = new Map<string, { name: string; total: number; count: number }>();
  for (const t of invTxns) {
    const name = merchantName(t.note ?? "");
    if (!destMap.has(name)) destMap.set(name, { name, total: 0, count: 0 });
    const d = destMap.get(name)!;
    d.total += t.amount;
    d.count++;
  }
  const investments = {
    total: invTotal,
    monthlyAvg: invMonths.size ? invTotal / invMonths.size : 0,
    byDestination: [...destMap.values()].sort((a, b) => b.total - a.total).slice(0, 8),
  };

  return NextResponse.json({ ...analytics, investments });
}
