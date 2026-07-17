"use client";

import { formatDate, money } from "@/lib/format";
import { Transaction } from "@/lib/types";
import { useCategories } from "@/components/CategoriesProvider";

export default function TransactionList({
  items,
  onEdit,
  onDelete,
}: {
  items: Transaction[];
  onEdit?: (t: Transaction) => void;
  onDelete?: (t: Transaction) => void;
}) {
  const cats = useCategories();
  if (!items.length) {
    return (
      <div className="card p-8 text-center text-sm text-muted">
        No transactions yet. Tap ➕ to add your first one.
      </div>
    );
  }

  return (
    <ul className="card divide-y divide-border overflow-hidden">
      {items.map((t) => {
        const meta = cats.meta(t.category);
        const income = t.type === "income";
        return (
          <li key={t._id} className="flex items-center gap-3 px-4 py-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
              style={{ background: `${meta.color}22` }}
            >
              {meta.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{meta.label}</p>
              <p className="truncate text-xs text-muted">
                {formatDate(t.date)}
                {t.note ? ` · ${t.note}` : ""}
              </p>
            </div>
            <span
              className={`shrink-0 font-semibold tabular-nums ${
                income ? "text-emerald-500" : "text-foreground"
              }`}
            >
              {income ? "+" : "−"}
              {money(t.amount)}
            </span>
            {(onEdit || onDelete) && (
              <div className="flex shrink-0 items-center gap-1">
                {onEdit && (
                  <button
                    onClick={() => onEdit(t)}
                    className="rounded-lg p-1.5 text-muted transition hover:bg-background"
                    aria-label="Edit"
                  >
                    ✏️
                  </button>
                )}
                {onDelete && (
                  <button
                    onClick={() => onDelete(t)}
                    className="rounded-lg p-1.5 text-muted transition hover:bg-background"
                    aria-label="Delete"
                  >
                    🗑️
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
