"use client";

import { useCallback, useEffect, useState } from "react";
import { api, AppSettings, CoachData } from "@/lib/api";
import { money } from "@/lib/format";
import HealthGauge from "@/components/coach/HealthGauge";
import Section from "@/components/coach/Section";
import EmergencyFundCard from "@/components/coach/EmergencyFundCard";
import SavingsSimulator from "@/components/coach/SavingsSimulator";

export default function CoachPage() {
  const [a, setA] = useState<CoachData | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [an, s] = await Promise.all([api.analytics(), api.getSettings()]);
      setA(an);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !a) {
    return <div className="card p-10 text-center text-sm text-muted">Looking at your money…</div>;
  }
  if (!a || !settings) return null;

  const scoreWord = a.health.score >= 70 ? "in good shape" : a.health.score >= 40 ? "doing okay" : "needs some care";
  const riskWord = a.risk === "High" ? "text-red-500" : a.risk === "Medium" ? "text-amber-500" : "text-emerald-500";
  const riskPlain = a.risk === "High" ? "High — keep an eye on it" : a.risk === "Medium" ? "Medium" : "Low — you're fine";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Your money coach 🤖</h1>
        <p className="text-sm text-muted">A simple, plain-English look at your money — no jargon.</p>
      </div>

      {/* Health score */}
      <div className="card p-5">
        <div className="flex items-center gap-5">
          <HealthGauge score={a.health.score} />
          <div>
            <p className="text-sm font-semibold">Your money is {scoreWord}</p>
            <p className="text-xs text-muted">A quick score out of 100, from the four things below. Higher is better.</p>
          </div>
        </div>
        <ul className="mt-4 space-y-3">
          {a.health.breakdown.map((b) => (
            <li key={b.label} className="border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <span className="font-medium">{b.label}</span>
                <span
                  className={
                    b.status === "Good"
                      ? "text-sm font-semibold text-emerald-500"
                      : b.status === "Poor"
                        ? "text-sm font-semibold text-red-500"
                        : b.status === "—"
                          ? "text-sm font-semibold text-muted"
                          : "text-sm font-semibold text-amber-500"
                  }
                >
                  {b.status}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted">{b.why}</p>
              {b.status !== "Good" && b.status !== "—" && (
                <p className="mt-0.5 text-xs text-brand">→ {b.tip}</p>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Plain summary */}
      {a.coach.length > 0 && (
        <Section title="Your month in a nutshell" icon="📋" hint="The most important things that happened with your money.">
          <ul className="space-y-2">
            {a.coach.map((c, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span>{c.icon}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Personality */}
      <Section title="Your money style" icon="🧬" hint="The kind of spender and saver you are, based on your habits.">
        <p className="text-lg font-semibold">{a.personality.type}</p>
        <p className="text-sm text-muted">{a.personality.blurb}</p>
        {a.personality.reasons.length > 0 && (
          <div className="mt-3 rounded-lg bg-background p-3">
            <p className="mb-1 text-xs font-medium text-muted">Why we say this:</p>
            <ul className="space-y-1 text-xs text-muted">
              {a.personality.reasons.map((r, i) => (
                <li key={i}>• {r}</li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      {/* Spending pace */}
      <Section title="Your spending pace" icon="🚦" hint="How fast you're spending, and what your month is likely to add up to.">
        <div className="mb-3 rounded-lg bg-background p-3">
          <p className="text-xs text-muted">You can spend about this a day for the rest of the month</p>
          <p className="text-2xl font-bold">{money(a.safePerDay)}<span className="text-sm font-normal text-muted"> /day</span></p>
          <p className="mt-1 text-xs text-muted">
            = {money(a.availableNow)} you have left{a.upcomingTotal > 0 ? `, minus ${money(a.upcomingTotal)} of bills still due` : ""}, split over the {a.daysLeft} days left in the month.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted">Likely total spend this month</p>
            <p className="text-lg font-semibold">{money(a.projectedSpend)}</p>
          </div>
          {a.projectedBalance !== null && (
            <>
              <div>
                <p className="text-xs text-muted">Likely balance at month-end</p>
                <p className="text-lg font-semibold">{money(a.projectedBalance)}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Chance of running low</p>
                <p className={`text-lg font-semibold ${riskWord}`}>{riskPlain}</p>
              </div>
            </>
          )}
        </div>
        {a.projectedBalance === null && (
          <p className="mt-2 text-xs text-muted">
            Add your current bank balance in the “Rainy-day fund” box below to see if you’ll run low before month-end.
          </p>
        )}
      </Section>

      {/* Emergency fund */}
      <EmergencyFundCard analytics={a} settings={settings} onSaved={load} />

      {/* Investments & savings */}
      <Section
        title="What you're putting away"
        icon="🌱"
        hint="Money you moved into savings and investments (SIPs, gold, transfers to other accounts)."
      >
        {a.investments.total > 0 ? (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-background p-3">
                <p className="text-xs text-muted">Put away so far</p>
                <p className="text-lg font-semibold text-emerald-500">{money(a.investments.total)}</p>
              </div>
              <div className="rounded-lg bg-background p-3">
                <p className="text-xs text-muted">On average per month</p>
                <p className="text-lg font-semibold">{money(a.investments.monthlyAvg)}</p>
              </div>
            </div>
            <p className="mb-1 text-xs font-medium text-muted">Where it's going:</p>
            <ul className="space-y-1.5 text-sm">
              {a.investments.byDestination.map((d, i) => (
                <li key={i} className="flex items-center justify-between">
                  <span className="truncate">
                    {d.name} <span className="text-xs text-muted">· {d.count}×</span>
                  </span>
                  <span className="font-medium tabular-nums">{money(d.total)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">
            Nothing tagged as savings or investment yet. In <b>Organize</b>, tag things like SIPs, gold or transfers
            as <b>🐖 Savings &amp; Investment</b> and they'll show up here.
          </p>
        )}
      </Section>

      {/* Compare vs your usual */}
      {a.vsSelf.categories.length > 0 && (
        <Section title="This month vs your usual" icon="📊" hint="How this month compares to a typical month for you.">
          <div className="mb-3 flex items-center justify-between rounded-lg bg-background px-3 py-2 text-sm">
            <span className="text-muted">Money kept</span>
            <span>
              <span className="font-semibold">{a.vsSelf.savingsRateThis.toFixed(0)}%</span>
              <span className="text-muted"> this month vs {a.vsSelf.savingsRateAvg.toFixed(0)}% usually</span>
            </span>
          </div>
          <ul className="space-y-1.5 text-sm">
            {a.vsSelf.categories.map((c) => {
              const up = c.thisShare > c.avgShare;
              return (
                <li key={c.category} className="flex items-center justify-between">
                  <span className="truncate">{c.label}</span>
                  <span className="tabular-nums">
                    <span className={up ? "text-red-500" : "text-emerald-500"}>
                      {up ? "more" : "less"} than usual {up ? "↑" : "↓"}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {/* Unusual spending */}
      {a.anomalies.length > 0 && (
        <Section title="Unusual spending" icon="🚨" hint="Categories where you spent a lot more than you normally do.">
          <ul className="space-y-2 text-sm">
            {a.anomalies.map((an) => (
              <li key={an.category} className="rounded-lg border-l-4 border-l-red-500 bg-background px-3 py-2">
                You spent <b>{money(an.thisMonth)}</b> on {an.label} — that's {an.pctOver.toFixed(0)}% more than your
                usual {money(an.avg)}.
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Big payments */}
      {a.largeTransfers.length > 0 && (
        <Section title="Big payments to double-check" icon="🔍" hint="Large one-off payments — just make sure they're expected.">
          <ul className="space-y-2 text-sm">
            {a.largeTransfers.map((t, i) => (
              <li key={i} className="rounded-lg bg-background px-3 py-2">
                <b>{money(t.amount)}</b> to {t.note}. Was this savings, an investment, or money moved to another account?
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Regular payments */}
      {a.subscriptions.length > 0 && (
        <Section title="Regular payments" icon="🔁" hint="Payments that repeat every month, like subscriptions.">
          <p className="mb-2 text-sm text-muted">
            You pay about <b className="text-foreground">{money(a.subsTotal)} a month</b> in repeating payments.
          </p>
          <ul className="space-y-1.5 text-sm">
            {a.subscriptions.map((s, i) => (
              <li key={i} className="flex items-center justify-between">
                <span className="truncate">
                  {s.name}
                  {s.monthsSince >= 2 && (
                    <span className="ml-2 text-xs text-amber-500">not paid in {s.monthsSince} months</span>
                  )}
                </span>
                <span className="font-medium tabular-nums">{money(s.amount)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Upcoming bills */}
      {a.upcomingBills.length > 0 && (
        <Section title="Bills still coming this month" icon="📆" hint="Regular payments that usually happen later in the month.">
          <ul className="space-y-1.5 text-sm">
            {a.upcomingBills.map((b, i) => (
              <li key={i} className="flex items-center justify-between">
                <span className="text-muted">around the {b.day}th</span>
                <span className="truncate px-2">{b.name}</span>
                <span className="font-medium tabular-nums">{money(b.amount)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-sm">
            <span className="text-muted">Left after these bills</span>
            <span className="font-semibold">{money(a.availableAfterBills)}</span>
          </div>
        </Section>
      )}

      {/* Streak + creeping-up */}
      <div className="grid gap-4 sm:grid-cols-2">
        {a.streak > 0 && (
          <Section title="Saving streak" icon="🔥" hint="Months in a row you kept at least 15% of your income.">
            <p className="text-3xl font-bold">{a.streak}</p>
            <p className="text-sm text-muted">month{a.streak === 1 ? "" : "s"} in a row 🎉</p>
          </Section>
        )}
        {a.inflation && (
          <Section title="Is your spending creeping up?" icon="📈" hint="Compares your recent months with your earlier months.">
            <p className={`text-3xl font-bold ${a.inflation.pct > 0 ? "text-red-500" : "text-emerald-500"}`}>
              {a.inflation.pct > 0 ? "Up " : "Down "}
              {Math.abs(a.inflation.pct).toFixed(0)}%
            </p>
            <p className="text-sm text-muted">
              You now spend about {money(a.inflation.to)} a month, vs {money(a.inflation.from)} earlier.
            </p>
          </Section>
        )}
      </div>

      {/* Where money goes */}
      {a.topMerchants.length > 0 && (
        <Section title="Where your money goes most" icon="🏪" hint="The places and people you pay the most.">
          <ul className="space-y-1.5 text-sm">
            {a.topMerchants.map((m, i) => (
              <li key={i} className="flex items-center justify-between">
                <span className="truncate">{m.name}</span>
                <span className="font-medium tabular-nums">{money(m.total)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Simulator */}
      <SavingsSimulator />

      <p className="px-2 pb-2 text-center text-xs text-muted">
        This is general guidance based on your own transactions — not personalised financial advice. For specific
        investment decisions, consider speaking to a licensed financial adviser.
      </p>
    </div>
  );
}
