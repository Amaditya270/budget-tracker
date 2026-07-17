"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { useCategories } from "@/components/CategoriesProvider";

type Merchant = { key: string; name: string; count: number; total: number; currentCategory: string };

export default function OrganizePage() {
  const categories = useCategories();
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyOther, setOnlyOther] = useState(true);
  const [savingKey, setSavingKey] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMerchants(await api.merchants());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const expenseCats = categories.byType("expense");

  const shown = useMemo(
    () => (onlyOther ? merchants.filter((m) => m.currentCategory === "other_expense") : merchants),
    [merchants, onlyOther]
  );

  const otherTotal = merchants
    .filter((m) => m.currentCategory === "other_expense")
    .reduce((a, m) => a + m.total, 0);

  async function assign(m: Merchant, category: string) {
    setSavingKey(m.key);
    try {
      await api.recategorize(m.key, category);
      setMerchants((prev) => prev.map((x) => (x.key === m.key ? { ...x, currentCategory: category } : x)));
    } finally {
      setSavingKey("");
    }
  }

  async function setGroup(key: string, group: "need" | "want" | "transfer") {
    await api.updateCategoryGroup(key, group);
    await categories.refresh();
  }

  const customExpense = categories.custom.filter((c) => c.type === "expense");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Organize spending 🧹</h1>
        <p className="text-sm text-muted">
          Assign a category to each merchant once — it applies to all their past and future transactions.
        </p>
      </div>

      <div className="card flex items-center justify-between p-4 text-sm">
        <span className="text-muted">
          Uncategorized: <b className="text-foreground">{money(otherTotal)}</b>
        </span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={onlyOther} onChange={(e) => setOnlyOther(e.target.checked)} />
          Only show uncategorized
        </label>
      </div>

      {customExpense.length > 0 && (
        <div className="card p-4">
          <p className="font-semibold">Your custom category types</p>
          <p className="mb-3 text-xs text-muted">
            Mark each as a need, a want, or savings/investment. “Savings” is excluded from spending and counted toward
            what you put away.
          </p>
          <ul className="space-y-2">
            {customExpense.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-2">
                <span className="truncate text-sm">
                  {c.icon} {c.label}
                </span>
                <div className="grid shrink-0 grid-cols-3 gap-1 rounded-lg bg-background p-1 text-xs">
                  {(["need", "want", "transfer"] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => setGroup(c.key, g)}
                      className={`rounded-md px-2 py-1 font-medium transition ${
                        (c.group ?? "want") === g ? "bg-brand text-white" : "text-muted"
                      }`}
                    >
                      {g === "transfer" ? "Savings" : g === "need" ? "Need" : "Want"}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-sm text-muted">Loading merchants…</div>
      ) : shown.length === 0 ? (
        <div className="card p-8 text-center text-sm text-muted">
          {onlyOther ? "🎉 Nothing left uncategorized!" : "No merchants found."}
        </div>
      ) : (
        <ul className="card divide-y divide-border overflow-hidden">
          {shown.map((m) => (
            <li key={m.key} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.name}</p>
                <p className="text-xs text-muted">
                  {m.count} txn{m.count === 1 ? "" : "s"} · {money(m.total)}
                </p>
              </div>
              <select
                value={m.currentCategory}
                disabled={savingKey === m.key}
                onChange={(e) => assign(m, e.target.value)}
                className="max-w-[9rem] rounded-lg border border-border bg-background px-2 py-1.5 text-sm outline-none focus:border-brand"
              >
                {expenseCats.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
