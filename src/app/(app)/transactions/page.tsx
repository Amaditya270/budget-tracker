"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import MonthPicker from "@/components/MonthPicker";
import TransactionList from "@/components/TransactionList";
import TransactionForm from "@/components/TransactionForm";
import ImportCsv from "@/components/ImportCsv";
import ImportPdf from "@/components/ImportPdf";
import { api } from "@/lib/api";
import { currentMonthKey } from "@/lib/dates";
import { money } from "@/lib/format";
import { Transaction } from "@/lib/types";

function TransactionsInner() {
  const router = useRouter();
  const params = useSearchParams();

  const [month, setMonth] = useState(currentMonthKey());
  const [items, setItems] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await api.listTransactions(month));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  // Open the form when arriving via the bottom-nav "Add" button (?add=1).
  useEffect(() => {
    if (params.get("add")) {
      setEditing(null);
      setFormOpen(true);
      router.replace("/transactions");
    }
  }, [params, router]);

  const totalIn = items.filter((t) => t.type === "income").reduce((a, t) => a + t.amount, 0);
  const totalOut = items.filter((t) => t.type === "expense").reduce((a, t) => a + t.amount, 0);

  async function remove(t: Transaction) {
    if (!confirm("Delete this transaction?")) return;
    await api.deleteTransaction(t._id);
    load();
  }

  async function deleteAll() {
    if (!confirm("Delete ALL transactions across every month? This cannot be undone.")) return;
    if (!confirm("Are you absolutely sure? Everything will be permanently removed.")) return;
    const { deleted } = await api.deleteAllTransactions();
    alert(`Deleted ${deleted} transaction${deleted === 1 ? "" : "s"}.`);
    load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Transactions</h1>
        <MonthPicker month={month} onChange={setMonth} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => setPdfOpen(true)}
          className="rounded-xl border border-border bg-surface py-2.5 text-sm font-medium text-foreground transition hover:border-brand"
        >
          🔒 HDFC PDF
        </button>
        <button
          onClick={() => setImportOpen(true)}
          className="rounded-xl border border-border bg-surface py-2.5 text-sm font-medium text-foreground transition hover:border-brand"
        >
          ⬆️ Import CSV
        </button>
        <Link
          href="/organize"
          className="flex items-center justify-center rounded-xl border border-border bg-surface py-2.5 text-sm font-medium text-foreground transition hover:border-brand"
        >
          🧹 Organize
        </Link>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">
          {items.length} item{items.length === 1 ? "" : "s"}
        </span>
        <span>
          <span className="text-emerald-500">+{money(totalIn)}</span>{" "}
          <span className="text-red-500">−{money(totalOut)}</span>
        </span>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-muted">Loading…</div>
      ) : (
        <TransactionList
          items={items}
          onEdit={(t) => {
            setEditing(t);
            setFormOpen(true);
          }}
          onDelete={remove}
        />
      )}

      {/* Desktop add button (mobile uses the bottom-nav ➕). */}
      <button
        onClick={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        className="hidden w-full rounded-xl bg-brand py-3 font-medium text-white transition hover:opacity-90 md:block"
      >
        ➕ Add transaction
      </button>

      <button
        onClick={deleteAll}
        className="mx-auto block pt-2 text-sm font-medium text-red-500 transition hover:text-red-600"
      >
        Delete all transactions
      </button>

      {formOpen && (
        <TransactionForm
          existing={editing}
          onClose={() => setFormOpen(false)}
          onSaved={() => {
            setFormOpen(false);
            load();
          }}
        />
      )}

      {importOpen && (
        <ImportCsv
          onClose={() => setImportOpen(false)}
          onDone={() => {
            setImportOpen(false);
            load();
          }}
        />
      )}

      {pdfOpen && (
        <ImportPdf
          onClose={() => setPdfOpen(false)}
          onDone={() => {
            setPdfOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<div className="card p-10 text-center text-sm text-muted">Loading…</div>}>
      <TransactionsInner />
    </Suspense>
  );
}
