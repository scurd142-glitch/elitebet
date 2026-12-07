"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/components/providers/auth-provider";
import { useDeposit } from "@/components/providers/deposit-provider";
import { api } from "@/lib/api";

const PRESETS = [100, 200, 500, 1000, 2000, 5000, 10000] as const;
const MIN = 50;
const MAX = 250_000;
type DepositPhase = "form" | "awaiting" | "success" | "failed";

function formatPreset(amount: number) {
  if (amount >= 1000) return `${amount / 1000}K`;
  return String(amount);
}

function isValidKenyanPhone(input: string) {
  const phone = input.trim().replace(/[\s()-]/g, "");
  return /^(?:0[17]\d{8}|254[17]\d{8}|\+254[17]\d{8})$/.test(phone);
}

export function DepositModal() {
  const { isOpen, closeDeposit } = useDeposit();
  const { user, balance, refreshBalance } = useAuth();
  const [selected, setSelected] = useState<number | null>(500);
  const [custom, setCustom] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<DepositPhase>("form");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [failureMessage, setFailureMessage] = useState("");
  const [canRetryStatus, setCanRetryStatus] = useState(false);

  useEffect(() => {
    if (!isOpen || phase !== "awaiting" || !paymentId) return;

    let active = true;
    const deadline = Date.now() + 2 * 60 * 1000;

    const pollStatus = async () => {
      while (active && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        if (!active) return;

        const result = await api.getDepositStatus(paymentId);
        if (!active) return;
        if (!result.success || !result.data) {
          setFailureMessage(result.message ?? "Could not check the deposit status.");
          setCanRetryStatus(true);
          setPhase("failed");
          return;
        }

        if (result.data.status === "completed") {
          setPhase("success");
          await refreshBalance();
          toast.success("Deposit successful! Your balance has been updated.");
          return;
        }
        if (result.data.status === "failed") {
          setFailureMessage("The M-Pesa deposit was not completed. You can try again.");
          setCanRetryStatus(false);
          setPhase("failed");
          return;
        }
      }

      if (active) {
        setFailureMessage("We could not confirm the deposit yet. You can check its status again.");
        setCanRetryStatus(true);
        setPhase("failed");
      }
    };

    void pollStatus();
    return () => {
      active = false;
    };
  }, [isOpen, paymentId, phase, refreshBalance]);

  if (!isOpen) return null;

  const customAmount = custom ? Number(custom.replace(/,/g, "")) : 0;
  const amount = custom ? customAmount : (selected ?? 0);
  const isAmountValid = Number.isInteger(amount) && amount >= MIN && amount <= MAX;
  const isPhoneValid = isValidKenyanPhone(phone);

  function dismiss() {
    setSelected(500);
    setCustom("");
    setPhone("");
    setLoading(false);
    setPhase("form");
    setPaymentId(null);
    setFailureMessage("");
    setCanRetryStatus(false);
    closeDeposit();
  }

  async function handleDeposit() {
    if (!user) {
      toast.error("Please log in to deposit");
      return;
    }
    if (!isAmountValid) {
      toast.error(`Amount must be between KES ${MIN} and KES ${MAX.toLocaleString()}`);
      return;
    }
    if (!isPhoneValid) {
      toast.error("Enter a valid Kenyan M-Pesa number");
      return;
    }

    setLoading(true);
    setFailureMessage("");
    const result = await api.initiateDeposit({ amount, phone });
    setLoading(false);

    if (!result.success || !result.data) {
      setFailureMessage(result.message ?? "Failed to start the M-Pesa deposit.");
      setCanRetryStatus(false);
      setPhase("failed");
      return;
    }

    setPaymentId(result.data.paymentId);
    setPhase("awaiting");
  }

  function retry() {
    setFailureMessage("");
    if (canRetryStatus && paymentId) {
      setPhase("awaiting");
      return;
    }
    setPaymentId(null);
    setPhase("form");
  }

  const isForm = phase === "form";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0a0e1a]/90 p-0 sm:items-center sm:p-4">
      <div className="max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#1e2530] bg-[#1a1f2e] sm:rounded-2xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-[#1e2530] bg-[#1a1f2e] px-4 py-3">
          <h2 className="text-lg font-bold text-[#ffffff]">Quick Deposit</h2>
          <button
            onClick={dismiss}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#6b7280] hover:bg-[#2d3448] hover:text-[#ffffff]"
            aria-label="Close deposit"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-4">
          <div className="flex items-center justify-between rounded-xl border border-[#1e2530] bg-[#2d3448] p-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#6b7280]">Your Balance</p>
              <p className="mt-1 text-2xl font-bold text-[#00C853]">KES {balance.toFixed(2)}</p>
            </div>
          </div>

          {isForm && (
            <>
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#6b7280]">Select Amount</p>
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setSelected(preset);
                        setCustom("");
                      }}
                      className={`rounded-lg border py-3 text-sm font-semibold transition-colors ${
                        selected === preset && !custom
                          ? "border-[#00C853] bg-[#00C853]/15 text-[#00C853]"
                          : "border-[#1e2530] bg-[#2d3448] text-[#ffffff] hover:border-[#00C853]/50"
                      }`}
                    >
                      {formatPreset(preset)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="deposit-amount" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#6b7280]">
                  Or Enter Custom
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#6b7280]">KES</span>
                  <input
                    id="deposit-amount"
                    type="number"
                    min={MIN}
                    max={MAX}
                    step={1}
                    placeholder="0"
                    value={custom}
                    onChange={(event) => {
                      setCustom(event.target.value);
                      setSelected(null);
                    }}
                    className="w-full rounded-xl border border-[#1e2530] bg-[#2d3448] py-3.5 pl-14 pr-4 text-lg font-semibold text-[#ffffff] outline-none focus:border-[#00C853]"
                  />
                </div>
                <p className="mt-2 text-xs text-[#6b7280]">
                  Min: KES {MIN.toLocaleString()} · Max: KES {MAX.toLocaleString()}
                </p>
              </div>

              <div>
                <label htmlFor="deposit-phone" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-[#6b7280]">
                  M-Pesa Phone Number
                </label>
                <input
                  id="deposit-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="07XX XXX XXX"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  aria-invalid={phone.length > 0 && !isPhoneValid}
                  className="w-full rounded-xl border border-[#1e2530] bg-[#2d3448] px-4 py-3.5 text-base font-semibold text-[#ffffff] outline-none focus:border-[#00C853]"
                />
                {phone.length > 0 && !isPhoneValid && (
                  <p className="mt-2 text-xs text-[#ef4444]">Enter a valid Kenyan number, e.g. 0712 345 678.</p>
                )}
              </div>

              <button
                type="button"
                disabled={loading || !isAmountValid || !isPhoneValid}
                onClick={handleDeposit}
                className="w-full rounded-xl bg-[#00C853] py-4 text-base font-bold text-[#ffffff] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {loading ? "Processing…" : `Deposit KES ${isAmountValid ? amount.toLocaleString() : "—"}`}
              </button>
            </>
          )}

          {phase === "awaiting" && (
            <div className="space-y-3 rounded-xl border border-[#1e2530] bg-[#2d3448] p-5 text-center">
              <h3 className="text-lg font-bold text-[#ffffff]">Check your phone and enter your M-Pesa PIN</h3>
              <p className="text-sm text-[#9aa0a6]">
                We sent an M-Pesa prompt to {phone}. This page will update when the deposit is confirmed.
              </p>
              <p className="text-xs text-[#6b7280]">Waiting for KES {amount.toLocaleString()}…</p>
            </div>
          )}

          {phase === "success" && (
            <div className="space-y-3 rounded-xl border border-[#00C853]/40 bg-[#00C853]/10 p-5 text-center">
              <h3 className="text-lg font-bold text-[#00C853]">Deposit successful</h3>
              <p className="text-sm text-[#9aa0a6]">Your wallet balance has been refreshed.</p>
              <button
                type="button"
                onClick={dismiss}
                className="w-full rounded-xl bg-[#00C853] py-3 font-bold text-white"
              >
                Done
              </button>
            </div>
          )}

          {phase === "failed" && (
            <div className="space-y-3 rounded-xl border border-[#ef4444]/40 bg-[#ef4444]/10 p-5 text-center">
              <h3 className="text-lg font-bold text-[#ef4444]">Deposit not confirmed</h3>
              <p className="text-sm text-[#9aa0a6]">{failureMessage}</p>
              <button
                type="button"
                onClick={retry}
                className="w-full rounded-xl bg-[#00C853] py-3 font-bold text-white"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
