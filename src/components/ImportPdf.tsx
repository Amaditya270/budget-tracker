"use client";

import { useState } from "react";
import { parseHdfcStatement, PdfPasswordError, ParsedRow } from "@/lib/pdfStatement";
import { categoryMeta } from "@/lib/categories";
import { money } from "@/lib/format";
import { api } from "@/lib/api";
import { applyLearned } from "@/lib/merchant";
import { disambiguateKeys } from "@/lib/importKey";

export default function ImportPdf({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [rows, setRows] = useState<ParsedRow[] | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ inserted: number; skipped: number; duplicates: number } | null>(null);

  async function read() {
    if (!file) return;
    setReading(true);
    setError("");
    setRows(null);
    try {
      const parsed = await parseHdfcStatement(file, password);
      if (parsed.length === 0) {
        setError("Couldn't find any transactions. Check the password, or the statement layout may differ.");
      }
      // Auto-apply categories learned from previously categorized transactions.
      const learnedMap = await api.learnedCategories().catch(() => ({}));
      setRows(disambiguateKeys(applyLearned(parsed, learnedMap)));
    } catch (e) {
      if (e instanceof PdfPasswordError) setError("Incorrect or missing PDF password.");
      else setError((e as Error).message || "Failed to read the PDF.");
    } finally {
      setReading(false);
    }
  }

  async function doImport() {
    if (!rows?.length) return;
    setImporting(true);
    setError("");
    try {
      setResult(await api.importTransactions(rows));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setImporting(false);
    }
  }

  const income = rows?.filter((r) => r.type === "income").reduce((a, r) => a + r.amount, 0) ?? 0;
  const expense = rows?.filter((r) => r.type === "expense").reduce((a, r) => a + r.amount, 0) ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="card flex max-h-[92vh] w-full max-w-lg flex-col rounded-b-none p-5 sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Import HDFC statement (PDF)</h2>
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
              <label className="mb-3 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-background px-4 py-6 text-center transition hover:border-brand">
                <span className="text-2xl">🔒</span>
                <span className="text-sm font-medium">{file?.name || "Choose your HDFC PDF statement"}</span>
                <span className="text-xs text-muted">Processed on your device — never uploaded</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setRows(null);
                    setError("");
                  }}
                  className="hidden"
                />
              </label>

              <label className="mb-1 block text-xs font-medium text-muted">PDF password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="The password your bank makes you enter"
                className="mb-3 w-full rounded-xl border border-border bg-background px-4 py-2.5 outline-none focus:border-brand"
              />

              <button
                onClick={read}
                disabled={!file || reading}
                className="mb-4 w-full rounded-xl bg-foreground/90 py-2.5 text-sm font-medium text-background transition hover:opacity-90 disabled:opacity-50"
              >
                {reading ? "Reading…" : "Read statement"}
              </button>

              {rows && rows.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium">{rows.length} transactions found</span>
                    <span>
                      <span className="text-emerald-500">+{money(income)}</span>{" "}
                      <span className="text-red-500">−{money(expense)}</span>
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-xl border border-border">
                    {rows.slice(0, 12).map((m, i) => {
                      const meta = categoryMeta(m.category);
                      return (
                        <div
                          key={i}
                          className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs last:border-0"
                        >
                          <span>{meta.icon}</span>
                          <span className="w-16 shrink-0 text-muted">{m.date}</span>
                          <span className="flex-1 truncate">{m.note || meta.label}</span>
                          <span className={m.type === "income" ? "text-emerald-500" : "text-foreground"}>
                            {m.type === "income" ? "+" : "−"}
                            {money(m.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {rows.length > 12 && (
                    <p className="mt-1 text-center text-xs text-muted">+{rows.length - 12} more…</p>
                  )}
                </div>
              )}

              {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
            </>
          )}
        </div>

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
              disabled={!rows?.length || importing}
              className="w-full rounded-xl bg-brand py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {importing ? "Importing…" : `Import ${rows?.length ?? 0} transactions`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
