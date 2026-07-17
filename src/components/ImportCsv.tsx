"use client";

import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import { guessCategory } from "@/lib/categoryGuess";
import { categoryMeta, TxType } from "@/lib/categories";
import { money } from "@/lib/format";
import { api } from "@/lib/api";
import { fingerprintKey, disambiguateKeys } from "@/lib/importKey";
import { applyLearned } from "@/lib/merchant";

type Raw = Record<string, string>;
type Mapped = { date: string; note: string; amount: number; type: TxType; category: string; importKey: string };

// Parse an amount cell: strips ₹, commas, spaces; ( ) means negative.
function parseAmount(v: string | undefined): number {
  if (!v) return NaN;
  let s = v.trim();
  const paren = /^\(.*\)$/.test(s);
  s = s.replace(/[()]/g, "").replace(/[^0-9.\-]/g, "");
  let n = parseFloat(s);
  if (paren) n = -Math.abs(n);
  return n;
}

// Parse dates. Handles YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY (dayFirst) or MM/DD.
function parseDate(v: string | undefined, dayFirst: boolean): string | null {
  if (!v) return null;
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (m) {
    let [, a, b, y] = m;
    const day = dayFirst ? a : b;
    const mon = dayFirst ? b : a;
    if (y.length === 2) y = "20" + y;
    const iso = `${y}-${mon.padStart(2, "0")}-${day.padStart(2, "0")}`;
    if (!isNaN(new Date(iso).getTime())) return iso;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function guessCol(headers: string[], patterns: RegExp[]): string {
  for (const p of patterns) {
    const h = headers.find((x) => p.test(x));
    if (h) return h;
  }
  return "";
}

export default function ImportCsv({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Raw[]>([]);
  const [fileName, setFileName] = useState("");
  const [mode, setMode] = useState<"single" | "split">("single");
  const [dayFirst, setDayFirst] = useState(true);
  const [expenseNegative, setExpenseNegative] = useState(true);
  const [dateCol, setDateCol] = useState("");
  const [descCol, setDescCol] = useState("");
  const [amountCol, setAmountCol] = useState("");
  const [debitCol, setDebitCol] = useState("");
  const [creditCol, setCreditCol] = useState("");
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ inserted: number; skipped: number; duplicates: number } | null>(null);
  const [learned, setLearned] = useState<Record<string, string>>({});

  useEffect(() => {
    api.learnedCategories().then(setLearned).catch(() => {});
  }, []);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setError("");
    Papa.parse<Raw>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const hs = (res.meta.fields ?? []).filter(Boolean);
        setHeaders(hs);
        setRows(res.data);
        // Auto-guess column mapping.
        setDateCol(guessCol(hs, [/date/i, /txn/i]));
        setDescCol(guessCol(hs, [/desc/i, /narration/i, /particular/i, /details/i, /remark/i, /transaction/i]));
        setAmountCol(guessCol(hs, [/amount/i, /amt/i]));
        const dc = guessCol(hs, [/debit/i, /withdrawal/i, /dr\b/i]);
        const cc = guessCol(hs, [/credit/i, /deposit/i, /cr\b/i]);
        setDebitCol(dc);
        setCreditCol(cc);
        if (dc && cc) setMode("split");
      },
      error: (err) => setError(err.message),
    });
  }

  // Build mapped rows from the current column selection.
  const mapped: Mapped[] = useMemo(() => {
    if (!rows.length || !dateCol) return [];
    const out: Mapped[] = [];
    for (const r of rows) {
      const date = parseDate(r[dateCol], dayFirst);
      if (!date) continue;
      const note = (descCol ? r[descCol] : "")?.trim() ?? "";

      let amount = NaN;
      let type: TxType = "expense";
      if (mode === "split") {
        const debit = parseAmount(r[debitCol]);
        const credit = parseAmount(r[creditCol]);
        if (Number.isFinite(debit) && debit > 0) {
          amount = debit;
          type = "expense";
        } else if (Number.isFinite(credit) && credit > 0) {
          amount = credit;
          type = "income";
        }
      } else {
        const raw = parseAmount(r[amountCol]);
        if (!Number.isFinite(raw) || raw === 0) continue;
        const isExpense = expenseNegative ? raw < 0 : raw > 0;
        type = isExpense ? "expense" : "income";
        amount = Math.abs(raw);
      }

      if (!Number.isFinite(amount) || amount <= 0) continue;
      const importKey = fingerprintKey(date, type, amount, note);
      out.push({ date, note, amount, type, category: guessCategory(note, type), importKey });
    }
    return disambiguateKeys(applyLearned(out, learned));
  }, [rows, dateCol, descCol, amountCol, debitCol, creditCol, mode, dayFirst, expenseNegative, learned]);

  const readyToMap = mode === "split" ? dateCol && debitCol && creditCol : dateCol && amountCol;

  async function doImport() {
    setImporting(true);
    setError("");
    try {
      const res = await api.importTransactions(mapped);
      setResult(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setImporting(false);
    }
  }

  const Select = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-brand"
    >
      <option value="">— none —</option>
      {headers.map((h) => (
        <option key={h} value={h}>
          {h}
        </option>
      ))}
    </select>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="card flex max-h-[92vh] w-full max-w-lg flex-col rounded-b-none p-5 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Import from CSV</h2>
          <button onClick={onClose} className="text-muted hover:text-foreground" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {result ? (
            <div className="py-6 text-center">
              <div className="text-4xl">✅</div>
              <p className="mt-2 font-semibold">Imported {result.inserted} transactions</p>
              {result.duplicates > 0 && (
                <p className="mt-1 text-sm text-muted">{result.duplicates} already existed — skipped.</p>
              )}
              {result.skipped > 0 && (
                <p className="mt-1 text-sm text-muted">{result.skipped} rows skipped (invalid).</p>
              )}
            </div>
          ) : (
            <>
              {/* File picker */}
              <label className="mb-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center transition hover:border-brand">
                <span className="text-2xl">📄</span>
                <span className="text-sm font-medium">
                  {fileName || "Choose a CSV file"}
                </span>
                <span className="text-xs text-muted">Bank / card statement export</span>
                <input type="file" accept=".csv,text/csv" onChange={onFile} className="hidden" />
              </label>

              {headers.length > 0 && (
                <>
                  {/* Amount mode toggle */}
                  <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-background p-1 text-sm">
                    {(["single", "split"] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setMode(m)}
                        className={`rounded-lg py-2 font-medium transition ${
                          mode === m ? "bg-brand text-white" : "text-muted"
                        }`}
                      >
                        {m === "single" ? "One amount column" : "Debit + Credit columns"}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted">Date column</label>
                      <Select value={dateCol} onChange={setDateCol} />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-muted">
                        Description column
                      </label>
                      <Select value={descCol} onChange={setDescCol} />
                    </div>

                    {mode === "single" ? (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted">
                            Amount column
                          </label>
                          <Select value={amountCol} onChange={setAmountCol} />
                        </div>
                        <label className="flex items-center gap-2 text-sm text-muted">
                          <input
                            type="checkbox"
                            checked={expenseNegative}
                            onChange={(e) => setExpenseNegative(e.target.checked)}
                          />
                          Negative amounts are expenses
                        </label>
                      </>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted">
                            Debit (out)
                          </label>
                          <Select value={debitCol} onChange={setDebitCol} />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted">
                            Credit (in)
                          </label>
                          <Select value={creditCol} onChange={setCreditCol} />
                        </div>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-sm text-muted">
                      <input
                        type="checkbox"
                        checked={dayFirst}
                        onChange={(e) => setDayFirst(e.target.checked)}
                      />
                      Dates are day-first (DD/MM/YYYY)
                    </label>
                  </div>

                  {/* Preview */}
                  {readyToMap && (
                    <div className="mt-4">
                      <p className="mb-2 text-sm font-medium">
                        Preview · {mapped.length} of {rows.length} rows ready
                      </p>
                      <div className="max-h-48 overflow-y-auto rounded-xl border border-border">
                        {mapped.slice(0, 8).map((m, i) => {
                          const meta = categoryMeta(m.category);
                          return (
                            <div
                              key={i}
                              className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs last:border-0"
                            >
                              <span>{meta.icon}</span>
                              <span className="w-16 shrink-0 text-muted">{m.date}</span>
                              <span className="flex-1 truncate">{m.note || meta.label}</span>
                              <span
                                className={
                                  m.type === "income" ? "text-emerald-500" : "text-foreground"
                                }
                              >
                                {m.type === "income" ? "+" : "−"}
                                {money(m.amount)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="mt-4 shrink-0">
          {result ? (
            <button
              onClick={onDone}
              className="w-full rounded-xl bg-brand py-3 font-medium text-white transition hover:opacity-90"
            >
              Done
            </button>
          ) : (
            <button
              onClick={doImport}
              disabled={!readyToMap || mapped.length === 0 || importing}
              className="w-full rounded-xl bg-brand py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {importing ? "Importing…" : `Import ${mapped.length} transaction${mapped.length === 1 ? "" : "s"}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
