import { Category } from "./categories";
import { money } from "./format";
import { currentMonthKey, monthLabel } from "./dates";
import { Summary, Transaction } from "./types";

export type Insight = { icon: string; text: string; tone: "good" | "bad" | "neutral" };

// Essential ("needs") spending categories. Everything else counts as
// discretionary ("wants").
const ESSENTIAL_KEYS = new Set(["groceries", "bills", "rent", "health", "petrol", "education"]);

export type DashboardInsights = {
  savingsRate: number; // % of income kept
  net: number;
  needs: number;
  wants: number;
  projectedExpense: number | null; // for the in-progress current month
  insights: Insight[];
};

function pct(part: number, whole: number): number {
  return whole > 0 ? (part / whole) * 100 : 0;
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function buildInsights(
  summary: Summary,
  transactions: Transaction[],
  month: string,
  today: Date,
  metaOf: (key: string) => Category
): DashboardInsights {
  const { totalExpense: expense, totalIncome: income, net, byCategory, prev } = summary;
  const savingsRate = pct(net, income);

  // Needs vs wants split, by each category's group (transfers are already
  // excluded from summary.byCategory upstream).
  let needs = 0;
  let wants = 0;
  for (const c of byCategory) {
    if ((metaOf(c.category).group ?? (ESSENTIAL_KEYS.has(c.category) ? "need" : "want")) === "need") needs += c.total;
    else wants += c.total;
  }

  // Days elapsed / projection (only meaningful for the current, in-progress month).
  // Projection uses MEDIAN daily spend so one-off spikes (rent, transfers) don't
  // blow up the estimate.
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const isCurrent = month === currentMonthKey();
  const elapsed = isCurrent ? Math.max(1, today.getDate()) : daysInMonth;

  let typicalDaily = 0;
  let projectedExpense: number | null = null;
  if (isCurrent && elapsed < daysInMonth) {
    const dayTotals = new Map<number, number>();
    for (const t of transactions) {
      if (t.type !== "expense") continue;
      const d = Number(t.date.slice(8, 10));
      dayTotals.set(d, (dayTotals.get(d) ?? 0) + t.amount);
    }
    const daily: number[] = [];
    for (let d = 1; d <= elapsed; d++) daily.push(dayTotals.get(d) ?? 0);
    typicalDaily = median(daily);
    projectedExpense = expense + typicalDaily * (daysInMonth - elapsed);
  }

  const insights: Insight[] = [];

  // 1. Savings rate.
  if (income > 0) {
    if (savingsRate >= 20)
      insights.push({ icon: "🎉", tone: "good", text: `You kept ${savingsRate.toFixed(0)}% of your income — a healthy savings rate.` });
    else if (savingsRate >= 0)
      insights.push({ icon: "💧", tone: "neutral", text: `You saved ${savingsRate.toFixed(0)}% of your income this month.` });
    else
      insights.push({ icon: "⚠️", tone: "bad", text: `You spent ${money(-net)} more than you earned this month.` });
  }

  // Credit-card spending — always surfaced, since clearing it drives savings.
  const cardCats = byCategory.filter(
    (c) => /credit|card/i.test(c.category) || /credit|card/i.test(metaOf(c.category).label)
  );
  const cardTotal = cardCats.reduce((a, c) => a + c.total, 0);
  if (cardTotal > 0) {
    insights.push({
      icon: "💳",
      tone: "bad",
      text: `You put ${money(cardTotal)} toward credit card this month. Clearing the balance in full avoids interest and frees up ${money(cardTotal * 0.1)}+/mo for savings.`,
    });
  }

  // 2. Month-over-month total spend.
  if (prev.expense > 0) {
    const diff = expense - prev.expense;
    const changePct = Math.abs(pct(diff, prev.expense));
    if (Math.abs(diff) / prev.expense >= 0.05) {
      insights.push({
        icon: diff < 0 ? "📉" : "📈",
        tone: diff < 0 ? "good" : "bad",
        text: `Spending is ${changePct.toFixed(0)}% ${diff < 0 ? "lower" : "higher"} than ${monthLabel(prevMonthKey(month), true)} (${money(Math.abs(diff))}).`,
      });
    }
  }

  // 3. Projected month-end spend vs income (current month only).
  if (projectedExpense !== null) {
    const perDay = typicalDaily > 0 ? ` (~${money(typicalDaily)}/day typical)` : "";
    if (income > 0 && projectedExpense > income) {
      insights.push({ icon: "🚨", tone: "bad", text: `You're on track to spend about ${money(projectedExpense)} by month-end${perDay} — more than you earned.` });
    } else {
      insights.push({ icon: "📅", tone: "neutral", text: `Projected to spend about ${money(projectedExpense)} by month-end${perDay}.` });
    }
  }

  // 4. Biggest category concentration.
  if (byCategory.length) {
    const top = byCategory[0];
    const share = pct(top.total, expense);
    if (share >= 40) {
      insights.push({ icon: metaOf(top.category).icon, tone: "neutral", text: `${metaOf(top.category).label} alone is ${share.toFixed(0)}% of your spending (${money(top.total)}).` });
    }
  }

  // 5. Biggest category jump vs last month.
  if (prev.byCategory.length && byCategory.length) {
    const prevMap = new Map(prev.byCategory.map((c) => [c.category, c.total]));
    let jump: { cat: string; delta: number; from: number } | null = null;
    for (const c of byCategory) {
      const before = prevMap.get(c.category) ?? 0;
      const delta = c.total - before;
      if (before > 0 && delta > 0 && (!jump || delta > jump.delta)) jump = { cat: c.category, delta, from: before };
    }
    if (jump && jump.delta / jump.from >= 0.5) {
      insights.push({ icon: "🔺", tone: "bad", text: `${metaOf(jump.cat).label} spending rose ${pct(jump.delta, jump.from).toFixed(0)}% vs last month.` });
    }
  }

  // 6. Suggestion: trim the top discretionary category.
  const topWant = byCategory.find((c) => !ESSENTIAL_KEYS.has(c.category) && c.total > 0);
  if (topWant && wants > 0) {
    const saving = topWant.total * 0.2;
    if (saving >= 50) {
      insights.push({ icon: "💡", tone: "good", text: `Trimming ${metaOf(topWant.category).label} by 20% would save ${money(saving)}/mo (~${money(saving * 12)}/yr).` });
    }
  }

  // 7. Largest single transaction.
  const biggest = transactions.filter((t) => t.type === "expense").sort((a, b) => b.amount - a.amount)[0];
  if (biggest && expense > 0 && pct(biggest.amount, expense) >= 25) {
    insights.push({ icon: "🧾", tone: "neutral", text: `Your largest expense was ${money(biggest.amount)} (${metaOf(biggest.category).label}).` });
  }

  return { savingsRate, net, needs, wants, projectedExpense, insights };
}

function prevMonthKey(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
}
