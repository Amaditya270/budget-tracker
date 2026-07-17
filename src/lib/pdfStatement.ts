import { guessCategory } from "./categoryGuess";
import { TxType } from "./categories";
import { fingerprintKey, refKey } from "./importKey";

export type ParsedRow = {
  date: string;
  note: string;
  amount: number;
  type: TxType;
  category: string;
  importKey: string;
};

type Token = { str: string; x: number };
type Line = { y: number; tokens: Token[] };

const AMOUNT_RE = /^-?[\d,]+\.\d{2}$/;
const DATE_RE = /^(\d{2})\/(\d{2})\/(\d{2,4})$/;

class PdfPasswordError extends Error {}
export { PdfPasswordError };

function toIso(d: string): string | null {
  const m = d.match(DATE_RE);
  if (!m) return null;
  let [, dd, mm, yy] = m;
  if (yy.length === 2) yy = "20" + yy;
  const iso = `${yy}-${mm}-${dd}`;
  return isNaN(new Date(iso).getTime()) ? null : iso;
}

function parseAmount(s: string): number {
  return parseFloat(s.replace(/,/g, ""));
}

// Extract every page's text as position-aware lines (grouped by y, sorted by x).
async function extractLines(data: ArrayBuffer, password: string): Promise<Line[]> {
  // Loaded lazily (browser-only) — pdf.js touches DOM globals at module eval,
  // which would crash server prerendering if imported at the top level.
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  let doc;
  try {
    doc = await pdfjs.getDocument({ data, password }).promise;
  } catch (e: unknown) {
    const name = (e as { name?: string })?.name;
    if (name === "PasswordException") {
      throw new PdfPasswordError("Incorrect or missing PDF password");
    }
    throw e;
  }

  const lines: Line[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const buckets = new Map<number, Token[]>();
    for (const item of content.items as { str: string; transform: number[] }[]) {
      if (!item.str.trim()) continue;
      const x = item.transform[4];
      const y = Math.round(item.transform[5]); // group items on the same baseline
      const key = y;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push({ str: item.str, x });
    }
    // Merge near-equal y baselines (within 2px) and sort tokens left-to-right.
    const sortedYs = [...buckets.keys()].sort((a, b) => b - a); // top -> bottom
    for (const y of sortedYs) {
      const tokens = buckets.get(y)!.sort((a, b) => a.x - b.x);
      lines.push({ y, tokens });
    }
  }
  return lines;
}

type RawRow = { date: string; note: string; amountToken: number; balance: number; ref: string };

const REF_RE = /^\d{6,}$/; // Chq./Ref.No. values are long digit runs.

// First-row direction can't use a balance delta (no prior balance), so fall
// back to a hint from the narration. Returns null if undecidable.
function directionHint(note: string): TxType | null {
  const n = note.toUpperCase();
  if (/\bCR\b/.test(n) || /\bNEFT CR/.test(n) || /\bIMPS CR/.test(n) || /\bUPI CR/.test(n))
    return "income";
  if (/SALARY|INTEREST|REFUND|CASHBACK|DIVIDEND|REVERSAL/.test(n)) return "income";
  if (/\bDR\b/.test(n)) return "expense";
  return null;
}

// Parse an HDFC statement's transaction table into rows.
export async function parseHdfcStatement(file: File, password: string): Promise<ParsedRow[]> {
  const data = await file.arrayBuffer();
  const lines = await extractLines(data, password);

  // Narration sits left of the Chq./Ref.No. column; use its x as a boundary so
  // ref numbers, value dates and amounts stay out of the note.
  let refX = Infinity;
  let openingBalance: number | null = null;
  for (const line of lines) {
    const text = line.tokens.map((t) => t.str).join(" ").toLowerCase();
    if (refX === Infinity && text.includes("narration") && text.includes("closing")) {
      const ref = line.tokens.find((t) => /^chq|ref/i.test(t.str));
      if (ref) refX = ref.x;
    }
    if (openingBalance === null && text.includes("opening balance")) {
      const num = line.tokens.map((t) => t.str.trim()).find((s) => AMOUNT_RE.test(s));
      if (num) openingBalance = parseAmount(num);
    }
  }

  // First pass: collect raw rows (date, narration, amount token, closing balance).
  const raw: RawRow[] = [];
  let cur: RawRow | null = null;

  for (const line of lines) {
    const toks = line.tokens;
    if (!toks.length) continue;
    const first = toks[0].str.trim();
    const lower = toks.map((t) => t.str).join(" ").toLowerCase();
    if (lower.includes("statement summary")) break;

    const noteToks = (ts: Token[]) =>
      ts
        .filter(
          (t) =>
            t.x < refX &&
            /[a-z]/i.test(t.str) &&
            !DATE_RE.test(t.str.trim()) &&
            !AMOUNT_RE.test(t.str.trim()) &&
            !REF_RE.test(t.str.trim())
        )
        .map((t) => t.str)
        .join(" ");

    if (DATE_RE.test(first)) {
      // The two decimal amounts on a row are [txn amount, closing balance];
      // the rightmost (largest x) is always the closing balance.
      const nums = toks
        .filter((t) => AMOUNT_RE.test(t.str.trim()))
        .map((t) => ({ v: parseAmount(t.str.trim()), x: t.x }))
        .sort((a, b) => a.x - b.x);
      const balance = nums.length ? nums[nums.length - 1].v : NaN;
      const amountToken = nums.length >= 2 ? nums[nums.length - 2].v : NaN;

      // Chq./Ref.No. sits between the narration boundary and the first amount.
      const firstAmtX = nums.length ? nums[0].x : Infinity;
      const ref = toks
        .filter(
          (t) =>
            t.x >= refX &&
            t.x < firstAmtX &&
            !DATE_RE.test(t.str.trim()) &&
            !AMOUNT_RE.test(t.str.trim())
        )
        .map((t) => t.str.trim())
        .join("");

      cur = { date: first, note: noteToks(toks.slice(1)), amountToken, balance, ref };
      raw.push(cur);
    } else if (cur) {
      const extra = noteToks(toks);
      if (extra) cur.note = (cur.note + " " + extra).trim();
    }
  }

  // Second pass: derive direction/amount from the closing-balance movement.
  const rows: ParsedRow[] = [];
  let prev: number | null = openingBalance;

  for (const r of raw) {
    let type: TxType;
    let amount: number;

    if (prev !== null && !isNaN(r.balance)) {
      const delta = Math.round((r.balance - prev) * 100) / 100;
      if (Math.abs(delta) >= 0.01) {
        type = delta < 0 ? "expense" : "income";
        amount = Math.abs(delta);
      } else {
        type = directionHint(r.note) ?? "expense";
        amount = isNaN(r.amountToken) ? 0 : r.amountToken;
      }
    } else {
      // No prior balance yet (first row / missing balance): use the hint.
      type = directionHint(r.note) ?? "expense";
      amount = isNaN(r.amountToken) ? 0 : r.amountToken;
    }
    if (!isNaN(r.balance)) prev = r.balance;

    const iso = toIso(r.date);
    const note = r.note.trim().replace(/\s+/g, " ").slice(0, 120);
    if (iso && amount > 0) {
      const importKey = r.ref ? refKey(r.ref) : fingerprintKey(iso, type, amount, note);
      rows.push({ date: iso, note, amount, type, category: guessCategory(note, type), importKey });
    }
  }

  return rows;
}
