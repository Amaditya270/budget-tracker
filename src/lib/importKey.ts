// A stable key used to skip already-imported transactions. Bank statements get
// a key from their unique reference number; everything else falls back to a
// fingerprint of the core fields.
export function fingerprintKey(
  date: string,
  type: string,
  amount: number,
  note: string
): string {
  const n = (note || "").trim().replace(/\s+/g, " ").toUpperCase().slice(0, 60);
  return `fp:${date}|${type}|${amount.toFixed(2)}|${n}`;
}

export function refKey(ref: string): string {
  return `ref:${ref.replace(/\s+/g, "").toUpperCase()}`;
}

// Two genuinely-distinct rows can share a key (same day, amount & payee with no
// bank ref to tell them apart). Append a deterministic #n to 2nd+ occurrences so
// they all import, while a re-upload of the same file produces the same keys and
// still dedups correctly.
export function disambiguateKeys<T extends { importKey?: string }>(rows: T[]): T[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    if (!r.importKey) return r;
    const n = seen.get(r.importKey) ?? 0;
    seen.set(r.importKey, n + 1);
    return n === 0 ? r : { ...r, importKey: `${r.importKey}#${n}` };
  });
}
