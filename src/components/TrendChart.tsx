"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { monthLabel } from "@/lib/dates";
import { money, moneyCompact } from "@/lib/format";
import { Summary } from "@/lib/types";

type Row = Summary["trend"][number];

function TooltipBox({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const row: Row = payload[0].payload;
  return (
    <div className="card px-3 py-2 text-xs">
      <p className="mb-1 font-medium">{monthLabel(label)}</p>
      <p className="text-emerald-500">In {money(row.income)}</p>
      <p className="text-red-500">Out {money(row.expense)}</p>
    </div>
  );
}

export default function TrendChart({ data }: { data: Row[] }) {
  return (
    <div className="card p-5">
      <h2 className="mb-4 font-semibold">Last 6 months</h2>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ left: -18, right: 4, top: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="month"
              tickFormatter={(m) => monthLabel(m, true).split(" ")[0]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
            />
            <YAxis
              tickFormatter={(v) => moneyCompact(v)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              width={52}
            />
            <Tooltip content={<TooltipBox />} cursor={{ fill: "var(--border)", opacity: 0.4 }} />
            <Bar dataKey="income" radius={[4, 4, 0, 0]} maxBarSize={22}>
              {data.map((d) => (
                <Cell key={`i-${d.month}`} fill="#22c55e" />
              ))}
            </Bar>
            <Bar dataKey="expense" radius={[4, 4, 0, 0]} maxBarSize={22}>
              {data.map((d) => (
                <Cell key={`e-${d.month}`} fill="#ef4444" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
