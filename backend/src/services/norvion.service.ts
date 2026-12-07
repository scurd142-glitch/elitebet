import crypto from "crypto";
import { env } from "../config/env";

type NorvionResponse<T> = {
  success: boolean;
  data?: T;
  error?: { code?: string; message?: string; details?: unknown };
};

type DepositRequestData = {
  transaction_request_id: string;
  status: string;
  message?: string;
};

export type NorvionDepositStatus =
  | "pending"
  | "success"
  | "cancelled"
  | "timeout"
  | "failed";

export type NorvionDepositStatusData = {
  status: NorvionDepositStatus;
  amount: number;
  reference: string;
  credited?: boolean;
  mpesa_receipt?: string | null;
};

export function normalizeKenyanPhone(input: string): string | null {
  const phone = input.trim().replace(/[\s()-]/g, "");
  const match = phone.match(/^(?:0([17]\d{8})|254([17]\d{8})|\+254([17]\d{8}))$/);
  if (!match) return null;

  const nationalNumber = match[1] ?? match[2] ?? match[3];
  return `254${nationalNumber}`;
}

async function requestNorvion<T>(path: string, body: Record<string, unknown>): Promise<T> {
  if (!env.NORVION_WALLET_ID || !env.NORVION_SECRET_KEY) {
    throw new Error("Norvion wallet credentials are not configured");
  }

  const response = await fetch(`${env.NORVION_BASE_URL.replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Wallet-Id": env.NORVION_WALLET_ID,
      "X-Wallet-Secret": env.NORVION_SECRET_KEY,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });

  let result: NorvionResponse<T>;
  try {
    result = (await response.json()) as NorvionResponse<T>;
  } catch {
    throw new Error("Norvion returned an invalid response");
  }

  if (!response.ok || !result.success) {
    throw new Error(result.error?.message ?? `Norvion request failed (${response.status})`);
  }
  if (result.data === undefined) {
    throw new Error("Norvion response did not contain data");
  }
  return result.data;
}

export async function initiateDeposit(params: {
  phone: string;
  amount: number;
  reference: string;
  description?: string;
}): Promise<{ transactionRequestId: string; status: "pending"; message: string }> {
  const body: Record<string, unknown> = {
    phone: params.phone,
    amount: params.amount,
    reference: params.reference,
    description: params.description,
  };
  if (env.NORVION_WEBHOOK_URL) body.callback_url = env.NORVION_WEBHOOK_URL;

  const data = await requestNorvion<DepositRequestData>("/v1/wallet/deposit", body);
  if (!data.transaction_request_id) {
    throw new Error("Norvion did not return a transaction request ID");
  }
  return {
    transactionRequestId: data.transaction_request_id,
    status: "pending",
    message: data.message ?? "Check your phone and enter your M-Pesa PIN.",
  };
}

export async function getDepositStatus(
  transactionRequestId: string
): Promise<NorvionDepositStatusData> {
  const data = await requestNorvion<NorvionDepositStatusData>("/v1/wallet/deposit/status", {
    transaction_request_id: transactionRequestId,
  });
  if (!["pending", "success", "cancelled", "timeout", "failed"].includes(data.status)) {
    throw new Error("Norvion returned an unknown deposit status");
  }
  if (!Number.isFinite(Number(data.amount))) {
    throw new Error("Norvion returned an invalid deposit amount");
  }
  return { ...data, amount: Number(data.amount) };
}

export function verifyNorvionWebhook(
  rawBody: Buffer | string,
  timestamp: string | undefined,
  signature: string | undefined
): boolean {
  if (!env.NORVION_SIGNING_KEY || !timestamp || !signature) return false;
  if (!/^\d+$/.test(timestamp) || !/^sha256=[a-f\d]{64}$/i.test(signature)) return false;

  const timestampSeconds = Number(timestamp);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(nowSeconds - timestampSeconds) > 300) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", env.NORVION_SIGNING_KEY)
    .update(timestamp)
    .update(".")
    .update(rawBody)
    .digest();
  const received = Buffer.from(signature.slice("sha256=".length), "hex");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}
