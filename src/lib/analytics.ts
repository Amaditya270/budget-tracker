import { money } from "./format";

export type AnTxn = {
  type: "expense" | "income";
  amount: number;
  category: string;
  note: string;
  date: string; // ISO
};

export type Settings = { emergencyFund: number; currentBalance: number };

const ESSENTIAL = new Set(["groceries", "bills", "rent", "health", "petrol", "education"]);

export type Analytics = ReturnType<typeof buildAnalytics>;

function clamp(n: number, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, n));
}
function median(nums: number[]) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function mean(nums: number[]) {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}
const mkey = (iso: string) => iso.slice(0, 7);
const dayOf = (iso: string) => Number(iso.slice(8, 10));
const isCardCat = (key: string, label: string) => /credit|card/i.test(key) || /credit|card/i.test(label);

// Groups an array into a Map keyed by fn(item).
function groupBy<T>(arr: T[], fn: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of arr) {
    const k = fn(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(x);
  }
  return m;
}

export function buildAnalytics(
  txns: AnTxn[],
  settings: Settings,
  today: Date,
  metaLabel: (key: string) => string,
  merchantKey: (note: string) => string,
  merchantName: (note: string) => string
) {
  const currentKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

  // ---- Monthly aggregates ----
  const byMonth = new Map<string, { income: number; expense: number }>();
  for (const t of txns) {
    const k = mkey(t.date);
    if (!byMonth.has(k)) byMonth.set(k, { income: 0, expense: 0 });
    const b = byMonth.get(k)!;
    if (t.type === "income") b.income += t.amount;
    else b.expense += t.amount;
  }
  const months = [...byMonth.entries()]
    .map(([key, v]) => ({ key, ...v, net: v.income - v.expense }))
    .sort((a, b) => a.key.localeCompare(b.key));

  const completed = months.filter((m) => m.key !== currentKey);
  const cur = byMonth.get(currentKey) ?? { income: 0, expense: 0 };
  const income = cur.income;
  const expense = cur.expense;
  const net = income - expense;
  const savingsRate = income > 0 ? (net / income) * 100 : 0;

  const avgMonthlyExpense =
    completed.length > 0 ? mean(completed.map((m) => m.expense)) : expense || 0;
  const avgSavingsRate =
    completed.length > 0
      ? mean(completed.filter((m) => m.income > 0).map((m) => ((m.income - m.expense) / m.income) * 100))
      : savingsRate;

  // ---- Per-category, per-month & per-merchant tables ----
  const expenseTxns = txns.filter((t) => t.type === "expense");
  const catMonth = new Map<string, Map<string, number>>(); // category -> month -> total
  for (const t of expenseTxns) {
    const k = mkey(t.date);
    if (!catMonth.has(t.category)) catMonth.set(t.category, new Map());
    const mm = catMonth.get(t.category)!;
    mm.set(k, (mm.get(k) ?? 0) + t.amount);
  }
  const curByCat = new Map<string, number>();
  for (const t of expenseTxns) if (mkey(t.date) === currentKey) curByCat.set(t.category, (curByCat.get(t.category) ?? 0) + t.amount);

  // ---- Credit card this month ----
  let cardSpend = 0;
  for (const [cat, total] of curByCat) if (isCardCat(cat, metaLabel(cat))) cardSpend += total;
  const cardRatio = income > 0 ? cardSpend / income : 0;

  // ---- Needs vs wants (this month) ----
  let needs = 0;
  let wants = 0;
  for (const [cat, total] of curByCat) (ESSENTIAL.has(cat) ? (needs += total) : (wants += total));
  const wantsRatio = needs + wants > 0 ? wants / (needs + wants) : 0;

  // ---- Emergency fund ----
  const recommendedFund = avgMonthlyExpense * 6;
  const monthsCovered = avgMonthlyExpense > 0 ? settings.emergencyFund / avgMonthlyExpense : 0;
  const emergencyFund = {
    current: settings.emergencyFund,
    recommended: recommendedFund,
    pct: recommendedFund > 0 ? clamp((settings.emergencyFund / recommendedFund) * 100) : 0,
    monthsCovered,
  };

  // ---- Spending stability (coefficient of variation of monthly expense) ----
  const exps = completed.map((m) => m.expense);
  const cv = exps.length >= 2 && mean(exps) > 0 ? stdev(exps) / mean(exps) : null;

  // ---- Financial Health Score ----
  const savingsScore = clamp((savingsRate / 25) * 100);
  const cardScore = clamp((1 - cardRatio / 0.5) * 100);
  const stabilityScore = cv === null ? 60 : clamp((1 - cv) * 100);
  const fundScore = clamp((monthsCovered / 6) * 100);
  const healthScore = Math.round(
    savingsScore * 0.3 + fundScore * 0.25 + cardScore * 0.25 + stabilityScore * 0.2
  );
  const status = (s: number) => (s >= 70 ? "Good" : s >= 40 ? "Average" : "Poor");
  const health = {
    score: healthScore,
    breakdown: [
      {
        label: "How much you keep",
        status: status(savingsScore),
        score: Math.round(savingsScore),
        why: `You keep ${savingsRate.toFixed(0)} of every 100 rupees you earn.`,
        tip: savingsRate >= 20 ? "Great — 20%+ is a strong habit." : `Try to reach 20%. You're at ${savingsRate.toFixed(0)}%.`,
      },
      {
        label: "Rainy-day savings",
        status: status(fundScore),
        why: `Your emergency money would cover about ${monthsCovered.toFixed(1)} month${monthsCovered === 1 ? "" : "s"} of spending.`,
        tip: monthsCovered >= 6 ? "You've hit the 6-month goal 🎉" : `Build toward 6 months (about ${money(recommendedFund)}).`,
        score: Math.round(fundScore),
      },
      {
        label: "Credit card use",
        status: status(cardScore),
        why: cardSpend > 0 ? `Card payments are ${(cardRatio * 100).toFixed(0)}% of your income.` : "You barely use credit cards.",
        tip: cardRatio >= 0.3 ? "Paying the full card bill each month avoids interest charges." : "Looks healthy — keep paying the full bill.",
        score: Math.round(cardScore),
      },
      {
        label: "Steady spending",
        status: cv === null ? "—" : status(stabilityScore),
        why: cv === null ? "Need a few more months to tell." : cv < 0.3 ? "Your spending stays fairly steady month to month." : "Your spending jumps around a lot month to month.",
        tip: "Steadier spending makes it easier to plan and save.",
        score: Math.round(stabilityScore),
      },
    ],
  };

  // ---- Financial Personality ----
  let personality: { type: string; blurb: string; reasons: string[] } = {
    type: "Balanced",
    blurb: "You spend and save in reasonable proportion.",
    reasons: [],
  };
  if (savingsRate >= 25 && cardRatio < 0.2)
    personality = { type: "Aggressive Saver", blurb: "You keep a large share of your income — great discipline.", reasons: [] };
  else if (net < 0 || cardRatio >= 0.4)
    personality = { type: "Debt-Heavy", blurb: "A big chunk goes to cards or overspending. Reining that in will help fast.", reasons: [] };
  else if (savingsRate >= 15)
    personality = { type: "Balanced", blurb: "You save steadily while still spending on life.", reasons: [] };
  else if (wantsRatio >= 0.6)
    personality = { type: "Impulsive Spender", blurb: "Most spending is discretionary. Small trims could boost savings a lot.", reasons: [] };
  personality.reasons = [
    `You keep about ${savingsRate.toFixed(0)}% of your income.`,
    `${(wantsRatio * 100).toFixed(0)}% of your spending is on non-essentials (eating out, shopping, fun).`,
    cardSpend > 0 ? `Credit card payments are ${(cardRatio * 100).toFixed(0)}% of your income.` : "You barely use credit cards.",
  ];

  // ---- Subscriptions (recurring, near-constant monthly charges) ----
  const byMerchant = groupBy(expenseTxns, (t) => merchantKey(t.note));
  const subscriptions: { name: string; amount: number; months: number; lastMonth: string; monthsSince: number }[] = [];
  for (const [, list] of byMerchant) {
    const monthsSet = new Map<string, number>();
    for (const t of list) monthsSet.set(mkey(t.date), (monthsSet.get(mkey(t.date)) ?? 0) + t.amount);
    if (monthsSet.size < 2) continue;
    const amounts = [...monthsSet.values()];
    const med = median(amounts);
    if (med <= 0) continue;
    const spread = (Math.max(...amounts) - Math.min(...amounts)) / med;
    if (spread > 0.2) continue; // not constant enough to be a subscription
    const lastMonth = [...monthsSet.keys()].sort().pop()!;
    const monthsSince = monthDiff(lastMonth, currentKey);
    subscriptions.push({ name: merchantName(list[0].note), amount: med, months: monthsSet.size, lastMonth, monthsSince });
  }
  subscriptions.sort((a, b) => b.amount - a.amount);
  const subsTotal = subscriptions.reduce((a, s) => a + s.amount, 0);

  // ---- Spending anomalies (category this month vs your own average) ----
  const anomalies: { category: string; label: string; thisMonth: number; avg: number; pctOver: number }[] = [];
  for (const [cat, thisMonth] of curByCat) {
    const hist = [...(catMonth.get(cat)?.entries() ?? [])].filter(([k]) => k !== currentKey).map(([, v]) => v);
    if (hist.length < 1) continue;
    const avg = mean(hist);
    if (avg > 0 && thisMonth > avg * 1.4 && thisMonth - avg >= 500) {
      anomalies.push({ category: cat, label: metaLabel(cat), thisMonth, avg, pctOver: ((thisMonth - avg) / avg) * 100 });
    }
  }
  anomalies.sort((a, b) => b.thisMonth - a.thisMonth);

  // ---- Large transfers this month (prompt user to confirm) ----
  const curExp = expenseTxns.filter((t) => mkey(t.date) === currentKey);
  const medTxn = median(curExp.map((t) => t.amount));
  const bigThreshold = Math.max(50000, income * 0.25, medTxn * 4);
  const largeTransfers = curExp
    .filter((t) => t.amount >= bigThreshold)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3)
    .map((t) => ({ note: merchantName(t.note), amount: t.amount, date: t.date, category: t.category, label: metaLabel(t.category) }));

  // ---- Recurring bill prediction (typical day-of-month) ----
  const recurring = groupBy(expenseTxns, (t) => merchantKey(t.note));
  const upcomingBills: { name: string; amount: number; day: number }[] = [];
  for (const [, list] of recurring) {
    const monthsSet = new Set(list.map((t) => mkey(t.date)));
    if (monthsSet.size < 2) continue; // recurring only
    const typicalDay = Math.round(median(list.map((t) => dayOf(t.date))));
    const typicalAmt = median(list.map((t) => t.amount));
    const seenThisMonth = list.some((t) => mkey(t.date) === currentKey);
    if (!seenThisMonth && typicalDay >= today.getDate()) {
      upcomingBills.push({ name: merchantName(list[0].note), amount: typicalAmt, day: typicalDay });
    }
  }
  upcomingBills.sort((a, b) => a.day - b.day);
  const upcomingTotal = upcomingBills.reduce((a, b) => a + b.amount, 0);

  // ---- Cash-flow / safe-to-spend (current month) ----
  const y = today.getFullYear();
  const mo = today.getMonth() + 1;
  const daysInMonth = new Date(y, mo, 0).getDate();
  const elapsed = Math.max(1, today.getDate());
  const remaining = Math.max(0, daysInMonth - today.getDate());
  const dayTotals = new Map<number, number>();
  for (const t of curExp) dayTotals.set(dayOf(t.date), (dayTotals.get(dayOf(t.date)) ?? 0) + t.amount);
  const daily: number[] = [];
  for (let d = 1; d <= elapsed; d++) daily.push(dayTotals.get(d) ?? 0);
  const typicalDaily = median(daily);
  const projectedSpend = expense + typicalDaily * remaining;

  const availableNow = settings.currentBalance > 0 ? settings.currentBalance : Math.max(0, income - expense);
  const safePerDay = remaining > 0 ? Math.max(0, (availableNow - upcomingTotal) / remaining) : 0;
  const availableAfterBills = availableNow - upcomingTotal;

  let projectedBalance: number | null = null;
  let risk: "Low" | "Medium" | "High" | null = null;
  if (settings.currentBalance > 0) {
    projectedBalance = settings.currentBalance - typicalDaily * remaining - upcomingTotal;
    const buffer = avgMonthlyExpense > 0 ? projectedBalance / avgMonthlyExpense : projectedBalance;
    risk = projectedBalance < 0 ? "High" : buffer < 0.15 ? "Medium" : "Low";
  }

  // ---- Savings streak (consecutive completed months saving >= 15%) ----
  let streak = 0;
  for (let i = completed.length - 1; i >= 0; i--) {
    const m = completed[i];
    const r = m.income > 0 ? ((m.income - m.expense) / m.income) * 100 : 0;
    if (r >= 15) streak++;
    else break;
  }

  // ---- Is spending creeping up? (average of earlier half vs recent half) ----
  // Uses half-vs-half averages, not first-vs-last, so one spiky month can't
  // flip the result. Needs at least 4 completed months to be meaningful.
  let inflation: { from: number; to: number; pct: number; earlierN: number; recentN: number } | null = null;
  if (completed.length >= 4) {
    const half = Math.floor(completed.length / 2);
    const earlier = completed.slice(0, half).map((m) => m.expense);
    const recent = completed.slice(completed.length - half).map((m) => m.expense);
    const from = mean(earlier);
    const to = mean(recent);
    if (from > 0) {
      inflation = { from, to, pct: ((to - from) / from) * 100, earlierN: earlier.length, recentN: recent.length };
    }
  }

  // ---- Top merchants (all-time) ----
  const merchantTotals = new Map<string, number>();
  for (const t of expenseTxns) {
    const n = merchantName(t.note);
    merchantTotals.set(n, (merchantTotals.get(n) ?? 0) + t.amount);
  }
  const topMerchants = [...merchantTotals.entries()]
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  // ---- Compare vs your average (category shares) ----
  const avgByCat = new Map<string, number>();
  for (const [cat, mm] of catMonth) {
    const vals = [...mm.entries()].filter(([k]) => k !== currentKey).map(([, v]) => v);
    if (vals.length) avgByCat.set(cat, mean(vals));
  }
  const vsSelf = {
    savingsRateThis: savingsRate,
    savingsRateAvg: avgSavingsRate,
    expenseThis: expense,
    expenseAvg: avgMonthlyExpense,
    categories: [...curByCat.entries()]
      .map(([cat, thisAmount]) => {
        const avgAmount = avgByCat.get(cat) ?? 0;
        return {
          category: cat,
          label: metaLabel(cat),
          thisShare: expense > 0 ? (thisAmount / expense) * 100 : 0,
          avgShare: avgMonthlyExpense > 0 ? (avgAmount / avgMonthlyExpense) * 100 : 0,
          thisAmount,
          avgAmount,
        };
      })
      .filter((c) => c.avgAmount > 0)
      .sort((a, b) => Math.abs(b.thisShare - b.avgShare) - Math.abs(a.thisShare - a.avgShare))
      .slice(0, 5),
  };

  // ---- AI monthly coach summary ----
  const coach: { icon: string; text: string }[] = [];
  if (net >= 0) coach.push({ icon: "✅", text: `You kept ${money(net)} this month — that's ${savingsRate.toFixed(0)} out of every 100 rupees you earned.` });
  else coach.push({ icon: "⚠️", text: `You spent ${money(-net)} more than you earned this month.` });
  const prevCard = cardHistoryPrev(catMonth, currentKey, metaLabel);
  if (cardSpend > 0 && prevCard > 0 && cardSpend > prevCard * 1.15)
    coach.push({ icon: "⚠️", text: `Your credit card payments went up ${(((cardSpend - prevCard) / prevCard) * 100).toFixed(0)}% compared to last month.` });
  if (wantsRatio >= 0.6) coach.push({ icon: "⚠️", text: `${(wantsRatio * 100).toFixed(0)}% of your spending went on non-essentials — things like eating out, shopping and fun.` });
  const extra = Math.round((avgMonthlyExpense * 0.1) / 500) * 500;
  if (extra >= 500) coach.push({ icon: "💡", text: `If you set aside just ${money(extra)} more a month, you'd have ${money(extra * 12)} saved in a year.` });

  const hasEnoughData = months.length >= 1;

  return {
    month: currentKey,
    income,
    expense,
    net,
    savingsRate,
    health,
    personality,
    emergencyFund,
    subscriptions,
    subsTotal,
    anomalies,
    largeTransfers,
    upcomingBills,
    upcomingTotal,
    availableAfterBills,
    availableNow,
    daysLeft: remaining,
    safePerDay,
    projectedSpend,
    projectedBalance,
    risk,
    streak,
    inflation,
    topMerchants,
    vsSelf,
    coach,
    monthsOfData: months.length,
    hasEnoughData,
  };
}

function stdev(nums: number[]) {
  const m = mean(nums);
  return Math.sqrt(mean(nums.map((n) => (n - m) ** 2)));
}
function monthDiff(from: string, to: string) {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}
function cardHistoryPrev(catMonth: Map<string, Map<string, number>>, currentKey: string, metaLabel: (k: string) => string) {
  const [y, m] = currentKey.split("-").map(Number);
  const prevKey = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
  let total = 0;
  for (const [cat, mm] of catMonth) if (isCardCat(cat, metaLabel(cat))) total += mm.get(prevKey) ?? 0;
  return total;
}
