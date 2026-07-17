"use client";

import { money } from "@/lib/format";

export default function SummaryCards({
  income,
  expense,
  net,
}: {
  income: number;
  expense: number;
  net: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <div className="card p-4">
        <p className="text-xs font-medium text-muted">Money in</p>
        <p className="mt-1 text-xl font-semibold text-emerald-500">{money(income)}</p>
      </div>
      <div className="card p-4">
        <p className="text-xs font-medium text-muted">Spent</p>
        <p className="mt-1 text-xl font-semibold text-red-500">{money(expense)}</p>
      </div>
      <div className="card col-span-2 p-4 md:col-span-1">
        <p className="text-xs font-medium text-muted">Net {net >= 0 ? "saved" : "over"}</p>
        <p
          className={`mt-1 text-xl font-semibold ${
            net >= 0 ? "text-foreground" : "text-red-500"
          }`}
        >
          {money(net)}
        </p>
      </div>
    </div>
  );
}
