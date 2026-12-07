"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Radio, ClipboardList, Dices, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/inplay", label: "Live", icon: Radio },
  { href: "/my-bets", label: "Bet History", icon: ClipboardList },
  { href: "/casino", label: "Casino", icon: Dices },
  { href: "/account", label: "Profile", icon: UserRound },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="fixed inset-x-0 bottom-0 z-50 flex h-[var(--bottom-nav-height)] items-center justify-around border-t border-border bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-1"
          >
            <Icon icon={item.icon} size="lg" className={isActive ? "text-primary" : "text-text-muted"} />
            <span
              className={cn(
                "text-[11px] font-medium leading-none",
                isActive ? "text-primary" : "text-text-muted"
              )}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
