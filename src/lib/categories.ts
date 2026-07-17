export type TxType = "expense" | "income";

// need = essential spending, want = discretionary spending,
// transfer = money moved to your own assets (savings/investment) — excluded
// from spending totals and counted as saved.
export type CatGroup = "need" | "want" | "transfer";

export type Category = {
  key: string;
  label: string;
  icon: string;
  color: string;
  type?: TxType; // set on user-created categories
  group?: CatGroup;
};

// Spending categories (money out). Colors feed the dashboard donut chart.
export const EXPENSE_CATEGORIES: Category[] = [
  { key: "food", label: "Food & Dining", icon: "🍔", color: "#ef4444", group: "want" },
  { key: "groceries", label: "Groceries", icon: "🛒", color: "#f97316", group: "need" },
  { key: "petrol", label: "Petrol & Transport", icon: "⛽", color: "#eab308", group: "need" },
  { key: "bills", label: "Bills & Utilities", icon: "💡", color: "#84cc16", group: "need" },
  { key: "rent", label: "Rent & Housing", icon: "🏠", color: "#22c55e", group: "need" },
  { key: "shopping", label: "Shopping", icon: "🛍️", color: "#14b8a6", group: "want" },
  { key: "entertainment", label: "Entertainment", icon: "🎬", color: "#06b6d4", group: "want" },
  { key: "health", label: "Health & Fitness", icon: "💊", color: "#3b82f6", group: "need" },
  { key: "travel", label: "Travel", icon: "✈️", color: "#8b5cf6", group: "want" },
  { key: "education", label: "Education", icon: "📚", color: "#a855f7", group: "need" },
  { key: "savings", label: "Savings & Investment", icon: "🐖", color: "#10b981", group: "transfer" },
  { key: "transfer", label: "Transfer", icon: "🔁", color: "#94a3b8", group: "transfer" },
  { key: "other_expense", label: "Other", icon: "📦", color: "#64748b", group: "want" },
];

// Income categories (money in / credit).
export const INCOME_CATEGORIES: Category[] = [
  { key: "salary", label: "Salary", icon: "💼", color: "#22c55e" },
  { key: "bonus", label: "Bonus", icon: "🎁", color: "#10b981" },
  { key: "refund", label: "Refund", icon: "↩️", color: "#06b6d4" },
  { key: "investment", label: "Investment", icon: "📈", color: "#3b82f6" },
  { key: "other_income", label: "Other", icon: "💰", color: "#64748b" },
];

export const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export function categoriesFor(type: TxType): Category[] {
  return type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
}

export function categoryMeta(key: string): Category {
  return (
    ALL_CATEGORIES.find((c) => c.key === key) ?? {
      key,
      label: key,
      icon: "❓",
      color: "#94a3b8",
    }
  );
}

// Resolves a category's group. Built-ins come from code; custom categories pass
// their stored group via the map.
export function groupOf(key: string, customGroups?: Record<string, CatGroup>): CatGroup {
  const builtin = ALL_CATEGORIES.find((c) => c.key === key)?.group;
  if (builtin) return builtin;
  return customGroups?.[key] ?? "want";
}
