"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { money } from "@/lib/format";
import { Summary } from "@/lib/types";
import { useCategories } from "@/components/CategoriesProvider";

export default function CategoryDonut({ data, total }: { data: Summary["byCategory"]; total: number }) {
  const cats = useCategories();
  if (!data.length) {
    return (
      <div className="card flex h-64 items-center justify-center p-6 text-sm text-muted">
        No spending this month yet.
      </div>
    );
  }

  const slices = data.map((d) => {
    const meta = cats.meta(d.category);
    return { ...d, ...meta, pct: total ? (d.total / total) * 100 : 0 };
  });

  return (
    <div className="card p-5">
      <h2 className="mb-4 font-semibold">Where it went</h2>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-48 w-48 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="total"
                nameKey="label"
                innerRadius={58}
                outerRadius={90}
                paddingAngle={2}
                stroke="none"
              >
                {slices.map((s) => (
                  <Cell key={s.key} fill={s.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-muted">Total</span>
            <span className="text-lg font-semibold">{money(total)}</span>
          </div>
        </div>

        <ul className="w-full flex-1 space-y-2">
          {slices.map((s) => (
            <li key={s.key} className="flex items-center gap-2 text-sm">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
              <span className="flex-1 truncate">
                {s.icon} {s.label}
              </span>
              <span className="tabular-nums text-muted">{s.pct.toFixed(0)}%</span>
              <span className="w-20 text-right font-medium tabular-nums">{money(s.total)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
