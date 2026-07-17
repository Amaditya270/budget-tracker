"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import MonthPicker from "@/components/MonthPicker";
import SummaryCards from "@/components/SummaryCards";
import SavingsCard from "@/components/SavingsCard";
import InsightsCard from "@/components/InsightsCard";
import NeedsWantsCard from "@/components/NeedsWantsCard";
import CategoryDonut from "@/components/CategoryDonut";
import TrendChart from "@/components/TrendChart";
import TransactionList from "@/components/TransactionList";
import { useCategories } from "@/components/CategoriesProvider";
import { api } from "@/lib/api";
import { currentMonthKey } from "@/lib/dates";
import { buildInsights } from "@/lib/insights";
import { Summary, Transaction } from "@/lib/types";

export default function DashboardPage() {
  const [month, setMonth] = useState(currentMonthKey());
  const [summary, setSummary] = useState<Summary | null>(null);
  const [items, setItems] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const categories = useCategories();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, list] = await Promise.all([api.summary(month), api.listTransactions(month)]);
      setSummary(s);
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const insights = useMemo(
    () => (summary ? buildInsights(summary, items, month, new Date(), categories.meta) : null),
    [summary, items, month, categories]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Overview</h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>

      {loading && !summary ? (
        <div className="card p-10 text-center text-sm text-muted">Loading…</div>
      ) : summary && insights ? (
        <>
          <SummaryCards income={summary.totalIncome} expense={summary.totalExpense} net={summary.net} />
          <SavingsCard rate={insights.savingsRate} net={summary.net} projected={insights.projectedExpense} />
          <InsightsCard insights={insights.insights} />
          <NeedsWantsCard needs={insights.needs} wants={insights.wants} />
          <CategoryDonut data={summary.byCategory} total={summary.totalExpense} />
          <TrendChart data={summary.trend} />

          <div className="flex items-center justify-between pt-2">
            <h2 className="font-semibold">Recent</h2>
            <Link href="/transactions" className="text-sm font-medium text-brand">
              See all →
            </Link>
          </div>
          <TransactionList items={items.slice(0, 5)} />
        </>
      ) : null}
    </div>
  );
}
