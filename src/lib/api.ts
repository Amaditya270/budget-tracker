import { Category } from "./categories";
import { Analytics } from "./analytics";
import { Summary, Transaction } from "./types";

export type AppSettings = { emergencyFund: number; currentBalance: number };

export type Investments = {
  total: number;
  monthlyAvg: number;
  byDestination: { name: string; total: number; count: number }[];
};
export type CoachData = Analytics & { investments: Investments };

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  summary: (month: string) =>
    fetch(`/api/summary?month=${month}`).then((r) => json<Summary>(r)),

  listTransactions: (month: string) =>
    fetch(`/api/transactions?month=${month}`).then((r) =>
      json<{ items: Transaction[] }>(r).then((d) => d.items)
    ),

  createTransaction: (payload: Partial<Transaction>) =>
    fetch(`/api/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => json<{ item: Transaction }>(r)),

  updateTransaction: (id: string, payload: Partial<Transaction>) =>
    fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => json<{ item: Transaction }>(r)),

  deleteTransaction: (id: string) =>
    fetch(`/api/transactions/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean }>(r)),

  importTransactions: (items: Partial<Transaction>[]) =>
    fetch(`/api/transactions/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    }).then((r) => json<{ inserted: number; skipped: number; duplicates: number }>(r)),

  deleteAllTransactions: () =>
    fetch(`/api/transactions`, { method: "DELETE" }).then((r) => json<{ deleted: number }>(r)),

  learnedCategories: () =>
    fetch(`/api/transactions/learn`).then((r) => json<{ map: Record<string, string> }>(r).then((d) => d.map)),

  analytics: () => fetch(`/api/analytics`).then((r) => json<CoachData>(r)),

  getSettings: () => fetch(`/api/settings`).then((r) => json<AppSettings>(r)),

  updateSettings: (payload: Partial<AppSettings>) =>
    fetch(`/api/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => json<AppSettings>(r)),

  listCategories: () =>
    fetch(`/api/categories`).then((r) => json<{ items: Category[] }>(r).then((d) => d.items)),

  createCategory: (payload: { label: string; type: string; icon: string; color: string; group?: string }) =>
    fetch(`/api/categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => json<{ item: Category }>(r)),

  updateCategoryGroup: (key: string, group: string) =>
    fetch(`/api/categories`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, group }),
    }).then((r) => json<{ item: Category }>(r)),

  merchants: () =>
    fetch(`/api/transactions/merchants`).then((r) =>
      json<{ items: { key: string; name: string; count: number; total: number; currentCategory: string }[] }>(r).then((d) => d.items)
    ),

  recategorize: (merchantKey: string, category: string) =>
    fetch(`/api/transactions/recategorize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ merchantKey, category }),
    }).then((r) => json<{ updated: number }>(r)),

  me: () => fetch(`/api/auth/me`).then((r) => json<{ name: string; email: string }>(r)),

  logout: () => fetch(`/api/auth/logout`, { method: "POST" }).then((r) => json<{ ok: boolean }>(r)),
};
