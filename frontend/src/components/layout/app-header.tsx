"use client";

import Link from "next/link";
import { Bell, Search } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useDeposit } from "@/components/providers/deposit-provider";
import { Icon } from "@/components/ui/icon";

export function AppHeader() {
  const { user, balance } = useAuth();
  const { openDeposit } = useDeposit();

  return (
    <header
      className="fixed inset-x-0 top-[var(--banner-height)] z-[100] flex h-[var(--header-height)] items-center gap-2 border-b border-border bg-surface px-3"
    >
      <Link
        href="/"
        aria-label="NiteBet home"
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-lg font-bold text-app"
      >
        N
      </Link>

      <div className="ml-auto flex min-w-0 items-center gap-1 rounded-xl border border-border bg-surface-2 py-1 pl-2 pr-1">
        <span className="truncate text-xs font-semibold tabular-nums text-text">
          KES {balance.toFixed(2)}
        </span>
        <button
          type="button"
          onClick={() => (user ? openDeposit() : window.location.assign("/login"))}
          aria-label="Deposit funds"
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary text-app"
        >
          <span aria-hidden="true" className="text-xl leading-none">+</span>
        </button>
      </div>
      <Link
        href="/notifications"
        className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text"
        aria-label="Notifications"
      >
        <Icon icon={Bell} />
        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-info" />
      </Link>
      <Link href="/search" aria-label="Search" className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-surface-2 text-text">
        <Icon icon={Search} />
      </Link>
    </header>
  );
}
