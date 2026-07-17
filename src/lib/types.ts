import { TxType } from "./categories";

export type Transaction = {
  _id: string;
  type: TxType;
  amount: number;
  category: string;
  note: string;
  date: string;
  importKey?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Summary = {
  month: string;
  totalExpense: number;
  totalIncome: number;
  net: number;
  count: number;
  totalTransfers: number;
  byCategory: { category: string; total: number }[];
  prev: { expense: number; income: number; byCategory: { category: string; total: number }[] };
  trend: { month: string; label: string; expense: number; income: number }[];
};
