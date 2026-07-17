"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Dashboard", icon: "📊" },
  { href: "/transactions", label: "History", icon: "🧾" },
  { href: "/transactions?add=1", match: "__add__", label: "Add", icon: "➕", primary: true },
  { href: "/coach", label: "Coach", icon: "🤖" },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur md:hidden">
      <div
        className="mx-auto flex max-w-3xl items-stretch justify-around"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {TABS.map((t) => {
          const active = pathname === (t.match ?? t.href);
          return (
            <Link
              key={t.label}
              href={t.href}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${
                active ? "text-brand" : "text-muted"
              }`}
            >
              <span
                className={
                  t.primary
                    ? "flex h-9 w-9 items-center justify-center rounded-full bg-brand text-base text-white shadow-lg shadow-brand/30"
                    : "text-lg"
                }
              >
                {t.icon}
              </span>
              {!t.primary && <span>{t.label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
