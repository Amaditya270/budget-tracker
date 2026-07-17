"use client";

import { useState } from "react";
import { money } from "@/lib/format";

// Pure-savings projection only — no assumed investment returns (I'm not a
// licensed advisor, so this shows what you'd accumulate by setting money aside).
export default function SavingsSimulator() {
  const [perMonth, setPerMonth] = useState(5000);

  const rows = [
    { label: "1 year", months: 12 },
    { label: "3 years", months: 36 },
    { label: "5 years", months: 60 },
    { label: "10 years", months: 120 },
  ];

  return (
    <div className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <span>🧮</span> What if you saved a bit more?
      </h2>
      <p className="mb-3 mt-0.5 text-xs text-muted">Drag the slider to see how small monthly savings add up over time.</p>
      <label className="mb-1 block text-xs font-medium text-muted">
        If I set aside this much extra each month
      </label>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-lg font-semibold">{money(perMonth)}</span>
        <input
          type="range"
          min={500}
          max={50000}
          step={500}
          value={perMonth}
          onChange={(e) => setPerMonth(Number(e.target.value))}
          className="flex-1 accent-[var(--brand)]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {rows.map((r) => (
          <div key={r.label} className="rounded-xl bg-background p-3 text-center">
            <p className="text-xs text-muted">{r.label}</p>
            <p className="mt-1 font-semibold">{money(perMonth * r.months)}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Set-aside savings only — excludes any investment returns.</p>
    </div>
  );
}
