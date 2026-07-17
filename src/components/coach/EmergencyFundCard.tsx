"use client";

import { useState } from "react";
import { Analytics } from "@/lib/analytics";
import { api, AppSettings } from "@/lib/api";
import { money } from "@/lib/format";

export default function EmergencyFundCard({
  analytics,
  settings,
  onSaved,
}: {
  analytics: Analytics;
  settings: AppSettings;
  onSaved: () => void;
}) {
  const [fund, setFund] = useState(String(settings.emergencyFund || ""));
  const [balance, setBalance] = useState(String(settings.currentBalance || ""));
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const ef = analytics.emergencyFund;

  async function save() {
    setSaving(true);
    try {
      await api.updateSettings({
        emergencyFund: Number(fund) || 0,
        currentBalance: Number(balance) || 0,
      });
      setEditing(false);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-semibold">
          <span>🛟</span> Rainy-day fund
        </h2>
        <button onClick={() => setEditing((v) => !v)} className="text-sm font-medium text-brand">
          {editing ? "Close" : "Edit"}
        </button>
      </div>
      <p className="mb-3 mt-0.5 text-xs text-muted">
        Money saved for emergencies. A good goal is enough to cover about 6 months of spending.
      </p>

      <div className="mb-2 flex items-end justify-between">
        <div>
          <p className="text-2xl font-bold">{money(ef.current)}</p>
          <p className="text-xs text-muted">
            Covers about {ef.monthsCovered.toFixed(1)} month{ef.monthsCovered === 1 ? "" : "s"} · goal is {money(ef.recommended)}
          </p>
        </div>
        <span className="text-sm font-medium">{ef.pct.toFixed(0)}% there</span>
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-background">
        <div
          className="h-full bg-emerald-500"
          style={{ width: `${Math.min(100, ef.pct)}%` }}
        />
      </div>

      {editing && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Money in your emergency / rainy-day account
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={fund}
              onChange={(e) => setFund(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 outline-none focus:border-brand"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Your current bank balance right now (optional)
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 outline-none focus:border-brand"
            />
          </div>
          <button
            onClick={save}
            disabled={saving}
            className="w-full rounded-xl bg-brand py-2.5 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      )}
    </div>
  );
}
