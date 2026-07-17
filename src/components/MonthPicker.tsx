"use client";

import { monthLabel } from "@/lib/dates";

// Shifts a "YYYY-MM" key by delta months.
function shift(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default function MonthPicker({
  month,
  onChange,
}: {
  month: string;
  onChange: (m: string) => void;
}) {
  return (
    <div className="flex items-center gap-1 rounded-full border border-border bg-surface p-1">
      <button
        onClick={() => onChange(shift(month, -1))}
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-background"
        aria-label="Previous month"
      >
        ‹
      </button>
      <span className="min-w-32 text-center text-sm font-medium">{monthLabel(month)}</span>
      <button
        onClick={() => onChange(shift(month, 1))}
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition hover:bg-background"
        aria-label="Next month"
      >
        ›
      </button>
    </div>
  );
}
