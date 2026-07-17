import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { Transaction } from "@/lib/models/Transaction";
import { monthRange, recentMonths } from "@/lib/dates";
import { currentMonthKey } from "@/lib/dates";
import { getUserId } from "@/lib/currentUser";
import { Category } from "@/lib/models/Category";
import { ALL_CATEGORIES } from "@/lib/categories";

// GET /api/summary?month=YYYY-MM
// Returns totals for the month, a category breakdown of spending, and a
// 6-month income/expense trend for the dashboard.
export async function GET(req: NextRequest) {
  await connectToDatabase();
  const userId = await getUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const month = req.nextUrl.searchParams.get("month") || currentMonthKey();
  const { start, end } = monthRange(month);

  // Categories that represent moving money to your own assets (savings /
  // investment / self-transfer). These are excluded from spending totals.
  const builtinTransfer = ALL_CATEGORIES.filter((c) => c.group === "transfer").map((c) => c.key);
  const customTransfer = await Category.find({ userId, group: "transfer" }).select("key").lean();
  const transferKeys = [...builtinTransfer, ...customTransfer.map((c) => c.key)];
  const notTransfer = { $nin: transferKeys };

  // Month totals by type (spending excludes transfers).
  const totalsAgg = await Transaction.aggregate([
    { $match: { userId, category: notTransfer, date: { $gte: start, $lt: end } } },
    { $group: { _id: "$type", total: { $sum: "$amount" }, count: { $sum: 1 } } },
  ]);

  // Total moved to savings/investments this month (shown separately).
  const transferAgg = await Transaction.aggregate([
    { $match: { userId, category: { $in: transferKeys }, type: "expense", date: { $gte: start, $lt: end } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const totalTransfers = transferAgg[0]?.total ?? 0;
  let totalExpense = 0;
  let totalIncome = 0;
  let count = 0;
  for (const row of totalsAgg) {
    if (row._id === "expense") totalExpense = row.total;
    if (row._id === "income") totalIncome = row.total;
    count += row.count;
  }

  // Spending broken down by category (money out only).
  const byCategoryAgg = await Transaction.aggregate([
    { $match: { userId, category: notTransfer, date: { $gte: start, $lt: end }, type: "expense" } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
    { $sort: { total: -1 } },
  ]);
  const byCategory = byCategoryAgg.map((r) => ({ category: r._id, total: r.total }));

  // Previous month — for month-over-month comparisons.
  const [py, pm] = month.split("-").map(Number);
  const prevKey = `${pm === 1 ? py - 1 : py}-${String(pm === 1 ? 12 : pm - 1).padStart(2, "0")}`;
  const prevRange = monthRange(prevKey);
  const prevTotalsAgg = await Transaction.aggregate([
    { $match: { userId, category: notTransfer, date: { $gte: prevRange.start, $lt: prevRange.end } } },
    { $group: { _id: "$type", total: { $sum: "$amount" } } },
  ]);
  let prevExpense = 0;
  let prevIncome = 0;
  for (const row of prevTotalsAgg) {
    if (row._id === "expense") prevExpense = row.total;
    if (row._id === "income") prevIncome = row.total;
  }
  const prevByCatAgg = await Transaction.aggregate([
    { $match: { userId, category: notTransfer, date: { $gte: prevRange.start, $lt: prevRange.end }, type: "expense" } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
  ]);
  const prevByCategory = prevByCatAgg.map((r) => ({ category: r._id, total: r.total }));

  // 6-month trend.
  const months = recentMonths(6);
  const trendStart = monthRange(months[0].key).start;
  const trendEnd = monthRange(months[months.length - 1].key).end;
  const trendAgg = await Transaction.aggregate([
    { $match: { userId, category: notTransfer, date: { $gte: trendStart, $lt: trendEnd } } },
    {
      $group: {
        _id: {
          y: { $year: "$date" },
          m: { $month: "$date" },
          type: "$type",
        },
        total: { $sum: "$amount" },
      },
    },
  ]);
  const trendMap = new Map<string, { expense: number; income: number }>();
  for (const { key } of months) trendMap.set(key, { expense: 0, income: 0 });
  for (const row of trendAgg) {
    const key = `${row._id.y}-${String(row._id.m).padStart(2, "0")}`;
    const bucket = trendMap.get(key);
    if (!bucket) continue;
    if (row._id.type === "expense") bucket.expense = row.total;
    if (row._id.type === "income") bucket.income = row.total;
  }
  const trend = months.map((mo) => ({
    month: mo.key,
    label: mo.label,
    ...trendMap.get(mo.key)!,
  }));

  return NextResponse.json({
    month,
    totalExpense,
    totalIncome,
    net: totalIncome - totalExpense,
    totalTransfers,
    count,
    byCategory,
    prev: { expense: prevExpense, income: prevIncome, byCategory: prevByCategory },
    trend,
  });
}
