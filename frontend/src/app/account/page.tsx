"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BadgeCheck,
  ChevronRight,
  Gift,
  LogOut,
  Moon,
  ShieldAlert,
  UserRound,
  Wallet,
} from "lucide-react";
import toast from "react-hot-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/components/providers/auth-provider";
import { useDeposit } from "@/components/providers/deposit-provider";
import { Icon } from "@/components/ui/icon";

function getInitials(name?: string) {
  if (!name) return "U";
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
}

function formatPhone(phone?: string) {
  if (!phone) return "254XXXXXXXXX";
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("254")) return digits;
  if (digits.startsWith("0")) return `254${digits.slice(1)}`;
  return digits;
}

const accountLinks = [
  { href: "/promotions", title: "Rewards", subtitle: "Explore promotions and bonuses", icon: Gift },
  { href: "/wallet", title: "Wallet", subtitle: "Balances and transactions", icon: Wallet },
  { href: "/dashboard/settings", title: "Account", subtitle: "Manage your account settings", icon: UserRound },
];

export default function AccountPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { openDeposit } = useDeposit();
  const { theme, setTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [account, setAccount] = useState<{
    wallet: { balance: number; casinoBalance: number; bonusBalance: number };
    sessions: { id: string; loginAt: string; device: string; browser: string }[];
    isVerified: boolean;
  } | null>(null);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: "", next: "", confirm: "" });

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }
    api.getAccount().then((res) => {
      if (res.success && res.data) {
        setAccount({
          wallet: res.data.wallet,
          sessions: res.data.sessions,
          isVerified: Boolean(res.data.user.phone),
        });
      }
      setLoading(false);
    });
  }, [user, router]);

  async function handlePasswordChange(event: React.FormEvent) {
    event.preventDefault();
    if (passwordForm.next !== passwordForm.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    const result = await api.changePassword({
      currentPassword: passwordForm.current,
      newPassword: passwordForm.next,
    });
    if (result.success) {
      toast.success("Password updated");
      setPasswordForm({ current: "", next: "", confirm: "" });
    } else {
      toast.error(result.message ?? "Failed to update password");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-4" aria-label="Loading profile">
        <div className="skeleton h-6 w-1/3 rounded" />
        <div className="card-surface flex items-center gap-4 p-5">
          <div className="skeleton h-14 w-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/3 rounded" />
            <div className="skeleton h-3 w-1/2 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="skeleton h-24 rounded-card" />
          <div className="skeleton h-24 rounded-card" />
        </div>
      </div>
    );
  }

  const wallet = account?.wallet;

  return (
    <div className="mx-auto min-h-screen max-w-lg space-y-5 px-4 pb-8 pt-4">
      <h1 className="text-2xl font-bold text-text">Profile</h1>

      <section className="card-surface flex items-center gap-4 p-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-app">
          {getInitials(user?.fullName)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-text">{user?.fullName}</p>
          <p className="mt-1 text-sm tabular-nums text-text-muted">{formatPhone(user?.phone)}</p>
          <span
            className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
              account?.isVerified ? "bg-primary/10 text-primary" : "bg-surface-2 text-text-muted"
            }`}
          >
            <Icon icon={account?.isVerified ? BadgeCheck : ShieldAlert} size="xs" />
            {account?.isVerified ? "Verified" : "Unverified"}
          </span>
        </div>
      </section>

      <section aria-label="Balances" className="grid grid-cols-2 gap-3">
        <div className="card-surface p-4">
          <p className="text-xs font-medium text-text-muted">Balance</p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-accent">
            KES {(wallet?.balance ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Casino: KES {(wallet?.casinoBalance ?? 0).toFixed(2)}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs font-medium text-text-muted">Bonus</p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-accent">
            KES {(wallet?.bonusBalance ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-text-muted">Available bonus funds</p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={openDeposit}
          className="min-h-12 rounded-control bg-primary px-4 py-3 text-sm font-semibold text-app transition-colors hover:bg-primary-hover"
        >
          Deposit
        </button>
        <button
          type="button"
          onClick={() => setShowWithdrawModal(true)}
          className="min-h-12 rounded-control bg-warn px-4 py-3 text-sm font-semibold text-app transition-colors"
        >
          Withdraw
        </button>
      </section>

      <section aria-label="Account navigation" className="card-surface divide-y divide-border overflow-hidden">
        {accountLinks.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="flex min-h-[68px] items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-info">
              <Icon icon={item.icon} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-text">{item.title}</span>
              <span className="mt-0.5 block truncate text-xs text-text-muted">{item.subtitle}</span>
            </span>
            <Icon icon={ChevronRight} size="sm" className="text-text-muted" />
          </Link>
        ))}
      </section>

      <form onSubmit={handlePasswordChange} className="card-surface space-y-3 p-4">
        <h2 className="text-base font-semibold text-text">Change password</h2>
        <input
          type="password"
          placeholder="Current password"
          value={passwordForm.current}
          onChange={(event) => setPasswordForm((current) => ({ ...current, current: event.target.value }))}
          className="input-field"
          required
        />
        <input
          type="password"
          placeholder="New password"
          value={passwordForm.next}
          onChange={(event) => setPasswordForm((current) => ({ ...current, next: event.target.value }))}
          className="input-field"
          required
          minLength={6}
        />
        <input
          type="password"
          placeholder="Confirm new password"
          value={passwordForm.confirm}
          onChange={(event) => setPasswordForm((current) => ({ ...current, confirm: event.target.value }))}
          className="input-field"
          required
          minLength={6}
        />
        <button type="submit" className="w-full rounded-control bg-surface-2 py-3 text-sm font-semibold text-text">
          Update password
        </button>
      </form>

      <section className="card-surface p-4">
        <h2 className="text-base font-semibold text-text">Recent sessions</h2>
        {account?.sessions.length ? (
          <ul className="mt-3 space-y-3">
            {account.sessions.map((session) => (
              <li key={session.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                <p className="text-sm text-text">{new Date(session.loginAt).toLocaleString()}</p>
                <p className="mt-1 text-xs text-text-muted">
                  {session.device} · {session.browser.slice(0, 60)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-text-muted">No session history yet.</p>
        )}
      </section>

      <section className="card-surface flex items-center justify-between p-4">
        <span className="flex items-center gap-2 text-sm font-medium text-text">
          <Icon icon={Moon} size="sm" />
          Theme
        </span>
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="min-h-11 rounded-control bg-surface-2 px-4 text-sm text-text"
        >
          {theme === "dark" ? "Dark" : "Light"}
        </button>
      </section>

      <button
        type="button"
        onClick={() => logout()}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-control bg-danger/10 py-3 text-sm font-semibold text-danger"
      >
        <Icon icon={LogOut} size="sm" />
        Log out
      </button>

      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-app/90 p-4">
          <div className="w-full max-w-md space-y-4 rounded-card border border-border bg-surface p-5">
            <h2 className="text-lg font-bold text-text">Withdraw</h2>
            <p className="text-sm text-text-muted">
              Withdrawals are currently unavailable. Please contact support.
            </p>
            <button
              type="button"
              onClick={() => setShowWithdrawModal(false)}
              className="min-h-11 w-full rounded-control bg-surface-2 text-sm font-semibold text-text"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
