"use client";

import { Insight } from "@/lib/insights";

const TONE: Record<Insight["tone"], string> = {
  good: "border-l-emerald-500",
  bad: "border-l-red-500",
  neutral: "border-l-brand",
};

export default function InsightsCard({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;

  return (
    <div className="card p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <span>✨</span> Smart insights
      </h2>
      <ul className="space-y-2">
        {insights.map((ins, i) => (
          <li
            key={i}
            className={`flex items-start gap-3 rounded-lg border-l-4 bg-background px-3 py-2.5 text-sm ${TONE[ins.tone]}`}
          >
            <span className="text-base leading-5">{ins.icon}</span>
            <span className="leading-5">{ins.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
