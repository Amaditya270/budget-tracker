"use client";

import { useEffect, useState } from "react";
import { TxType } from "@/lib/categories";
import { api } from "@/lib/api";
import { toDateInput } from "@/lib/format";
import { Transaction } from "@/lib/types";
import { useCategories } from "@/components/CategoriesProvider";

const SWATCHES = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#64748b"];

export default function TransactionForm({
  existing,
  onClose,
  onSaved,
}: {
  existing?: Transaction | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const categories = useCategories();
  const [type, setType] = useState<TxType>(existing?.type ?? "expense");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [category, setCategory] = useState(existing?.category ?? "food");
  const [note, setNote] = useState(existing?.note ?? "");
  const [date, setDate] = useState(toDateInput(existing?.date ?? new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // New-category creator state.
  const [creating, setCreating] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newIcon, setNewIcon] = useState("🏷️");
  const [newColor, setNewColor] = useState(SWATCHES[0]);
  const [newGroup, setNewGroup] = useState<"need" | "want" | "transfer">("want");
  const [savingCat, setSavingCat] = useState(false);

  const cats = categories.byType(type);

  // Keep the selected category valid when switching type.
  useEffect(() => {
    if (!cats.some((c) => c.key === category)) setCategory(cats[0].key);
  }, [type, cats]); // eslint-disable-line react-hooks/exhaustive-deps

  async function addCategory() {
    const label = newLabel.trim();
    if (!label) return;
    setSavingCat(true);
    try {
      const { item } = await api.createCategory({ label, type, icon: newIcon || "🏷️", color: newColor, group: newGroup });
      await categories.refresh();
      setCategory(item.key);
      setCreating(false);
      setNewLabel("");
      setNewIcon("🏷️");
      setNewColor(SWATCHES[0]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSavingCat(false);
    }
  }

  async function save() {
    setError("");
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError("Enter a valid amount");
      return;
    }
    setSaving(true);
    try {
      const payload = { type, amount: amt, category, note, date };
      if (existing) await api.updateTransaction(existing._id, payload);
      else await api.createTransaction(payload);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="card w-full max-w-md rounded-b-none p-5 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{existing ? "Edit" : "Add"} transaction</h2>
          <button onClick={onClose} className="text-muted hover:text-foreground" aria-label="Close">
            ✕
          </button>
        </div>

        {/* Expense / Income toggle */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-background p-1">
          {(["expense", "income"] as TxType[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`rounded-lg py-2 text-sm font-medium capitalize transition ${
                type === t
                  ? t === "expense"
                    ? "bg-red-500 text-white"
                    : "bg-emerald-500 text-white"
                  : "text-muted"
              }`}
            >
              {t === "expense" ? "Spent" : "Received"}
            </button>
          ))}
        </div>

        <label className="mb-1 block text-xs font-medium text-muted">Amount</label>
        <input
          type="number"
          inputMode="decimal"
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className="mb-4 w-full rounded-xl border border-border bg-background px-4 py-3 text-lg outline-none focus:border-brand"
        />

        <label className="mb-1 block text-xs font-medium text-muted">Category</label>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {cats.map((c) => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-xs transition ${
                category === c.key
                  ? "border-brand bg-brand/10 text-foreground"
                  : "border-border text-muted hover:border-brand/40"
              }`}
            >
              <span className="text-lg">{c.icon}</span>
              <span className="text-center leading-tight">{c.label}</span>
            </button>
          ))}
          <button
            onClick={() => setCreating((v) => !v)}
            className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-border px-2 py-2 text-xs text-muted transition hover:border-brand hover:text-foreground"
          >
            <span className="text-lg">➕</span>
            <span className="text-center leading-tight">New</span>
          </button>
        </div>

        {creating && (
          <div className="mb-4 rounded-xl border border-border bg-background p-3">
            <div className="mb-2 flex items-center gap-2">
              <input
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value.slice(0, 2))}
                className="w-12 rounded-lg border border-border bg-surface px-2 py-2 text-center text-lg outline-none focus:border-brand"
                aria-label="Emoji"
              />
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Category name"
                className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              />
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {SWATCHES.map((s) => (
                <button
                  key={s}
                  onClick={() => setNewColor(s)}
                  className={`h-6 w-6 rounded-full transition ${newColor === s ? "ring-2 ring-offset-2 ring-offset-background" : ""}`}
                  style={{ background: s, boxShadow: newColor === s ? `0 0 0 2px ${s}` : "none" }}
                  aria-label={`Color ${s}`}
                />
              ))}
            </div>
            {type === "expense" && (
              <div className="mb-3">
                <label className="mb-1 block text-xs font-medium text-muted">Counts as</label>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface p-1 text-xs">
                  {(["need", "want", "transfer"] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => setNewGroup(g)}
                      className={`rounded-md py-1.5 font-medium capitalize transition ${
                        newGroup === g ? "bg-brand text-white" : "text-muted"
                      }`}
                    >
                      {g === "transfer" ? "Transfer" : g}
                    </button>
                  ))}
                </div>
                {newGroup === "transfer" && (
                  <p className="mt-1 text-xs text-muted">Excluded from spending (savings/investment/transfer).</p>
                )}
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={addCategory}
                disabled={!newLabel.trim() || savingCat}
                className="flex-1 rounded-lg bg-brand py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {savingCat ? "Adding…" : "Add category"}
              </button>
              <button
                onClick={() => setCreating(false)}
                className="rounded-lg border border-border px-3 py-2 text-sm text-muted"
              >
                Cancel
              </button>
            </div>
            <p className="mt-2 text-xs text-muted">Added as {type === "expense" ? "spending" : "income"} category.</p>
          </div>
        )}

        <div className="mb-4 grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Note</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none focus:border-brand"
            />
          </div>
        </div>

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <button
          onClick={save}
          disabled={saving}
          className="w-full rounded-xl bg-brand py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Saving…" : existing ? "Save changes" : "Add transaction"}
        </button>
      </div>
    </div>
  );
}
