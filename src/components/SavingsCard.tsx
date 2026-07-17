"use client";

import { money } from "@/lib/format";

export default function SavingsCard({
  rate,
  net,
  projected,
}: {
  rate: number;
  net: number;
  projected: number | null;
}) {
  const clamped = Math.max(0, Math.min(100, rate));
  const R = 34;
  const C = 2 * Math.PI * R;
  const dash = (clamped / 100) * C;

  const color = rate >= 20 ? "#22c55e" : rate >= 0 ? "#eab308" : "#ef4444";
  const status =
    rate >= 20 ? "Great saving" : rate >= 10 ? "On track" : rate >= 0 ? "Tight month" : "Overspent";

  return (
    <div className="card flex items-center gap-5 p-5">
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 80 80" className="h-24 w-24 -rotate-90">
          <circle cx="40" cy="40" r={R} fill="none" stroke="var(--border)" strokeWidth="8" />
          <circle
            cx="40"
            cy="40"
            r={R}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${C}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold">{rate.toFixed(0)}%</span>
          <span className="text-[10px] text-muted">saved</span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold" style={{ color }}>
          {status}
        </p>
        <p className="mt-0.5 text-2xl font-bold">{money(net)}</p>
        <p className="text-xs text-muted">
          {net >= 0 ? "kept this month" : "over budget this month"}
        </p>
        {projected !== null && (
          <p className="mt-1 text-xs text-muted">
            Projected month-end spend: <span className="font-medium text-foreground">{money(projected)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
