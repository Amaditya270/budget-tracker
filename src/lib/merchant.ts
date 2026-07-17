// Derives a stable "merchant" signature from a transaction narration so the
// same recurring payee maps to the same key across months. UPI narrations carry
// a VPA (name@bank) which is the most stable identifier; otherwise we fall back
// to the payee's leading words.
export function merchantKey(note: string): string {
  const s = (note || "").toUpperCase();

  const vpa = s.match(/[A-Z0-9._-]+@[A-Z]+/);
  if (vpa) return vpa[0];

  let t = s
    .replace(/\b(UPI|NEFT|IMPS|RTGS|ACH|CR|DR|PAYMENT FROM PHONE|PAYMENT|FROM|PHONE|PAID VIA|VIA)\b/g, " ")
    .replace(/[0-9]+/g, " ")
    .replace(/[^A-Z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.split(" ").filter(Boolean).slice(0, 3).join(" ");
}

// Known brands to display nicely when their name appears in a narration.
const BRANDS = [
  "Swiggy", "Zomato", "Amazon", "Flipkart", "Myntra", "Uber", "Ola", "Rapido", "Netflix",
  "Spotify", "Hotstar", "BigBasket", "Blinkit", "Zepto", "DMart", "Starbucks", "Zee5",
  "Apple", "Google", "PhonePe", "Paytm", "Cred", "Airtel", "Jio", "Cult", "Apollo",
  "MakeMyTrip", "BookMyShow", "Dominos", "McDonald", "KFC", "Audible", "YouTube",
];

// A human-friendly merchant name for display (best-effort).
export function merchantName(note: string): string {
  const s = (note || "").toUpperCase();
  for (const b of BRANDS) if (s.includes(b.toUpperCase())) return b;

  // UPI-<NAME>-<vpa>... → take <NAME>.
  const upi = note.match(/UPI-([^-@]+)/i);
  if (upi) return titleCase(upi[1].trim());

  const key = merchantKey(note);
  return key.includes("@") ? key.split("@")[0].toLowerCase() : titleCase(key);
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .slice(0, 28);
}

// Overrides each row's category with the learned one for its merchant, when a
// mapping exists. The user's past choice wins over the keyword guess.
export function applyLearned<T extends { note: string; category: string }>(
  rows: T[],
  map: Record<string, string>
): T[] {
  return rows.map((r) => {
    const key = merchantKey(r.note);
    const learned = key ? map[key] : undefined;
    return learned ? { ...r, category: learned } : r;
  });
}
