"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Icon } from "@/components/ui/icon";
import { MessageCircle } from "lucide-react";
import { useDeposit } from "@/components/providers/deposit-provider";

const BARE_ROUTES = ["/login", "/register", "/verify-2fa", "/dashboard"];
const NO_HEADER_ROUTES = ["/games/aviator"];
const ADMIN_PREFIX = "/admin";
const AUTH_CALLBACK_PREFIX = "/payments";

function shouldShowAppChrome(pathname: string) {
  if (BARE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`))) {
    return false;
  }
  if (pathname.startsWith(ADMIN_PREFIX)) return false;
  if (pathname.startsWith(AUTH_CALLBACK_PREFIX)) return false;
  return true;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const showChrome = shouldShowAppChrome(pathname);
  const showHeader = !NO_HEADER_ROUTES.includes(pathname);
  const { openDeposit } = useDeposit();

  if (!showChrome) {
    return <div className="app-main-content--bare bg-app">{children}</div>;
  }

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[101] flex h-[var(--banner-height)] items-center justify-between border-b border-border bg-app px-4 text-xs">
        <span className="text-text-muted">Deposit via M-Pesa</span>
        <button
          type="button"
          onClick={() => openDeposit()}
          className="font-semibold text-primary"
        >
          Deposit
        </button>
      </div>
      {showHeader && <AppHeader />}
      <div className="app-main-content bg-app">{children}</div>
      <BottomNav />
      <Link
        href="/contact"
        aria-label="Contact support"
        className="fixed right-4 z-40 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-primary text-app shadow-lg"
        style={{ bottom: "calc(var(--bottom-nav-height) + 16px)" }}
      >
        <Icon icon={MessageCircle} size="md" />
      </Link>
    </>
  );
}
