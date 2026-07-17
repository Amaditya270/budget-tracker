"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  ALL_CATEGORIES,
  Category,
  categoryMeta as staticMeta,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TxType,
} from "@/lib/categories";
import { api } from "@/lib/api";

type Ctx = {
  custom: Category[];
  byType: (type: TxType) => Category[];
  meta: (key: string) => Category;
  refresh: () => Promise<void>;
};

const CategoriesContext = createContext<Ctx | null>(null);

export function CategoriesProvider({ children }: { children: React.ReactNode }) {
  const [custom, setCustom] = useState<Category[]>([]);

  const refresh = useCallback(async () => {
    try {
      setCustom(await api.listCategories());
    } catch {
      /* keep built-ins on failure */
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const byType = useCallback(
    (type: TxType) => {
      const base = type === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
      return [...base, ...custom.filter((c) => c.type === type)];
    },
    [custom]
  );

  const meta = useCallback(
    (key: string) => custom.find((c) => c.key === key) ?? staticMeta(key),
    [custom]
  );

  return (
    <CategoriesContext.Provider value={{ custom, byType, meta, refresh }}>
      {children}
    </CategoriesContext.Provider>
  );
}

export function useCategories(): Ctx {
  const ctx = useContext(CategoriesContext);
  // Fallback to built-ins only if used outside the provider.
  if (!ctx) {
    return {
      custom: [],
      byType: (t) => (t === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES),
      meta: staticMeta,
      refresh: async () => {},
    };
  }
  return ctx;
}

export { ALL_CATEGORIES };
