import { TxType } from "./categories";

// Maps keywords found in a transaction description to a category key.
// First match wins; order roughly by specificity.
const RULES: { category: string; keywords: string[] }[] = [
  { category: "petrol", keywords: ["petrol", "fuel", "bpcl", "hpcl", "indian oil", "iocl", "shell", "uber", "ola", "rapido", "irctc", "metro", "toll", "fastag", "parking", "railway"] },
  { category: "groceries", keywords: ["bigbasket", "blinkit", "zepto", "grofers", "dmart", "reliance fresh", "grocery", "supermarket", "kirana", "more retail", "spencer"] },
  { category: "food", keywords: ["swiggy", "zomato", "restaurant", "cafe", "coffee", "starbucks", "mcdonald", "kfc", "domino", "pizza", "hotel", "bar", "eatery", "food", "dine"] },
  { category: "bills", keywords: ["electricity", "water bill", "gas bill", "broadband", "airtel", "jio", "vodafone", "vi ", "bsnl", "recharge", "dth", "tata power", "adani", "bescom", "bill pay", "utility"] },
  { category: "rent", keywords: ["rent", "landlord", "maintenance", "society", "housing", "nobroker"] },
  { category: "shopping", keywords: ["amazon", "flipkart", "myntra", "ajio", "meesho", "nykaa", "tatacliq", "shopping", "mall", "lifestyle", "westside", "zara", "h&m", "decathlon"] },
  { category: "entertainment", keywords: ["netflix", "hotstar", "prime video", "spotify", "bookmyshow", "pvr", "inox", "cinema", "movie", "gaana", "youtube", "game", "playstation"] },
  { category: "health", keywords: ["pharmacy", "apollo", "medplus", "hospital", "clinic", "doctor", "medical", "1mg", "pharmeasy", "gym", "cult", "fitness", "diagnostic", "lab"] },
  { category: "travel", keywords: ["makemytrip", "goibibo", "cleartrip", "indigo", "vistara", "air india", "spicejet", "flight", "airbnb", "oyo", "booking.com", "travel", "yatra"] },
  { category: "education", keywords: ["course", "udemy", "coursera", "school", "college", "tuition", "byju", "unacademy", "book", "fees"] },
];

const INCOME_HINTS = ["salary", "credit", "interest", "refund", "cashback", "dividend", "received", "neft cr", "imps cr", "payout"];

export function guessCategory(description: string, type: TxType): string {
  const text = (description || "").toLowerCase();
  if (type === "income") {
    if (text.includes("salary")) return "salary";
    if (text.includes("refund") || text.includes("cashback")) return "refund";
    if (text.includes("interest") || text.includes("dividend")) return "investment";
    return "other_income";
  }
  for (const rule of RULES) {
    if (rule.keywords.some((k) => text.includes(k))) return rule.category;
  }
  return "other_expense";
}

// Heuristic: does this description look like money coming in?
export function looksLikeIncome(description: string): boolean {
  const text = (description || "").toLowerCase();
  return INCOME_HINTS.some((k) => text.includes(k));
}
