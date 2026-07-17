"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/api";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/transactions", label: "Transactions" },
  { href: "/organize", label: "Organize" },
  { href: "/coach", label: "Coach" },
];

export default function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const [name, setName] = useState("");

  useEffect(() => {
    api.me().then((u) => setName(u.name)).catch(() => {});
  }, []);

  async function logout() {
    await api.logout();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="text-xl">💰</span>
          <span>Budget</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active ? "bg-brand/10 text-brand" : "text-muted hover:text-foreground"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {name && <span className="hidden text-sm text-muted sm:inline">{name}</span>}
          <button
            onClick={logout}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition hover:text-foreground"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
