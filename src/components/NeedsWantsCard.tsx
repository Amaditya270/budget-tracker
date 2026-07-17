"use client";

import { useState } from "react";
import { money } from "@/lib/format";

export default function NeedsWantsCard({ needs, wants }: { needs: number; wants: number }) {
  const [showInfo, setShowInfo] = useState(false);
  const total = needs + wants;
  if (total <= 0) return null;
  const needsPct = (needs / total) * 100;

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 font-semibold">
          Needs vs Wants
          <button
            onClick={() => setShowInfo((v) => !v)}
            className="flex h-4 w-4 items-center justify-center rounded-full border border-muted text-[10px] font-bold text-muted transition hover:border-foreground hover:text-foreground"
            aria-label="How this is calculated"
          >
            i
          </button>
        </h2>
        <span className="text-xs text-muted">{needsPct.toFixed(0)}% essentials</span>
      </div>

      {showInfo && (
        <div className="mb-3 rounded-lg bg-background p-3 text-xs leading-5 text-muted">
          <p className="mb-1">
            <span className="font-medium text-foreground">Needs</span> are essentials: Rent, Bills,
            Groceries, Petrol & Transport, Health, Education.
          </p>
          <p>
            <span className="font-medium text-foreground">Wants</span> are everything else —
            dining, shopping, entertainment, travel, and any custom categories you add.
          </p>
        </div>
      )}

      <div className="flex h-3 w-full overflow-hidden rounded-full bg-background">
        <div className="h-full bg-blue-500" style={{ width: `${needsPct}%` }} />
        <div className="h-full bg-amber-500" style={{ width: `${100 - needsPct}%` }} />
      </div>

      <div className="mt-3 flex justify-between text-sm">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
          <span className="text-muted">Needs</span>
          <span className="font-medium">{money(needs)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-medium">{money(wants)}</span>
          <span className="text-muted">Wants</span>
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
        </div>
      </div>
    </div>
  );
}
