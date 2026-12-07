import express from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, type AuthRequest } from "../middleware/auth";
import { creditDeposit } from "../services/deposit.service";
import {
  getDepositStatus,
  initiateDeposit,
  normalizeKenyanPhone,
  verifyNorvionWebhook,
} from "../services/norvion.service";
import { toNumber } from "../utils/money";

const router = express.Router();

const initSchema = z.object({
  amount: z.number().int().min(50).max(250_000),
  phone: z.string(),
});

type NorvionWebhookPayload = {
  event?: string;
  data?: {
    transaction_request_id?: string;
    status?: string;
    amount?: number | string;
    reference?: string;
  };
};

function getHeader(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function mapPaymentStatus(status: string): "pending" | "completed" | "failed" {
  if (status === "COMPLETED") return "completed";
  if (status === "PENDING") return "pending";
  return "failed";
}

function amountMatches(paymentAmount: unknown, providerAmount: number, reference: string) {
  const expectedAmount = Number(paymentAmount);
  if (Number.isFinite(providerAmount) && expectedAmount === providerAmount) return true;

  console.error("Norvion deposit amount mismatch", {
    reference,
    expectedAmount,
    providerAmount,
  });
  return false;
}

router.post("/initialize", requireAuth, async (req, res) => {
  const parsed = initSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      error: { message: parsed.error.issues[0]?.message ?? "Invalid deposit request" },
    });
  }

  const phone = normalizeKenyanPhone(parsed.data.phone);
  if (!phone) {
    return res.status(400).json({
      success: false,
      error: { message: "Enter a valid Kenyan M-Pesa number" },
    });
  }

  const authUser = (req as AuthRequest).user!;
  let payment;
  try {
    payment = await prisma.payment.create({
      data: {
        userId: authUser.id,
        amount: parsed.data.amount,
        currency: "KES",
        provider: "NORVION",
        type: "DEPOSIT",
        status: "PENDING",
      },
    });
  } catch (error) {
    console.error("Failed to create Norvion deposit", error);
    return res.status(500).json({
      success: false,
      error: { message: "Could not create deposit" },
    });
  }

  try {
    const initiated = await initiateDeposit({
      phone,
      amount: parsed.data.amount,
      reference: payment.id,
      description: "EliteBet deposit",
    });
    await prisma.payment.update({
      where: { id: payment.id },
      data: { externalRef: initiated.transactionRequestId },
    });

    return res.json({
      success: true,
      data: {
        paymentId: payment.id,
        reference: initiated.transactionRequestId,
        status: initiated.status,
        message: initiated.message,
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Norvion deposit initialization failed";
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "FAILED", failedReason: reason },
    });
    console.error("Norvion deposit initialization failed", error);
    return res.status(502).json({
      success: false,
      error: { message: reason },
    });
  }
});

router.get("/status/:paymentId", requireAuth, async (req, res) => {
  try {
    const paymentId = String(req.params.paymentId);
    const authUser = (req as AuthRequest).user!;
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) {
      return res.status(404).json({
        success: false,
        error: { message: "Payment not found" },
      });
    }
    if (payment.userId !== authUser.id) {
      return res.status(403).json({ success: false, error: { message: "Forbidden" } });
    }

    if (
      payment.status === "PENDING" &&
      payment.externalRef &&
      payment.provider === "NORVION"
    ) {
      const providerStatus = await getDepositStatus(payment.externalRef);
      if (providerStatus.status === "success") {
        if (!amountMatches(payment.amount, providerStatus.amount, payment.id)) {
          return res.status(400).json({
            success: false,
            error: { message: "Norvion deposit amount mismatch" },
          });
        }
        await creditDeposit(payment);
      } else if (providerStatus.status !== "pending") {
        await prisma.payment.updateMany({
          where: { id: payment.id, status: "PENDING" },
          data: {
            status: "FAILED",
            failedReason: `Norvion deposit ${providerStatus.status}`,
          },
        });
      }
    }

    const [currentPayment, wallet] = await Promise.all([
      prisma.payment.findUnique({ where: { id: payment.id } }),
      prisma.wallet.findUnique({ where: { userId: payment.userId } }),
    ]);

    return res.json({
      success: true,
      data: {
        status: mapPaymentStatus(currentPayment?.status ?? payment.status),
        amount: toNumber(payment.amount),
        balance: wallet ? toNumber(wallet.balance) : 0,
      },
    });
  } catch (error) {
    console.error("Failed to check Norvion deposit status", error);
    return res.status(502).json({
      success: false,
      error: { message: error instanceof Error ? error.message : "Could not check deposit status" },
    });
  }
});

router.post("/webhook", (req, res) => {
  const rawBody = req.rawBody;
  const timestamp = getHeader(req.headers["x-norvion-timestamp"]);
  const signature = getHeader(req.headers["x-norvion-signature"]);

  if (!rawBody || !verifyNorvionWebhook(rawBody, timestamp, signature)) {
    return res.status(401).end("Invalid Norvion webhook signature");
  }

  let payload: NorvionWebhookPayload;
  try {
    payload = JSON.parse(rawBody.toString());
  } catch {
    console.error("Norvion webhook has invalid JSON");
    return res.status(200).json({ status: "ok" });
  }

  res.status(200).json({ status: "ok" });

  if (
    !payload.event?.startsWith("deposit.") ||
    !["deposit.success", "deposit.failed", "deposit.cancelled", "deposit.timeout"].includes(
      payload.event
    )
  ) {
    return;
  }

  void processNorvionWebhook(payload).catch((error) => {
    console.error("Failed to process Norvion webhook", error);
  });
});

async function processNorvionWebhook(payload: NorvionWebhookPayload) {
  const event = payload.event;
  const data = payload.data;
  if (!event || !data) {
    console.error("Norvion deposit webhook is missing event data");
    return;
  }

  let payment = data.reference
    ? await prisma.payment.findFirst({
        where: { id: data.reference, provider: "NORVION" },
      })
    : null;
  if (!payment && data.transaction_request_id) {
    payment = await prisma.payment.findFirst({
      where: { externalRef: data.transaction_request_id, provider: "NORVION" },
    });
  }
  if (!payment) {
    console.error("Norvion webhook references an unknown payment", {
      reference: data.reference,
      transactionRequestId: data.transaction_request_id,
    });
    return;
  }

  if (event === "deposit.success") {
    if (data.status !== "success") {
      console.error("Norvion success webhook has a non-success status", {
        paymentId: payment.id,
        status: data.status,
      });
      return;
    }
    if (!amountMatches(payment.amount, Number(data.amount), payment.id)) return;
    if (payment.status === "PENDING") await creditDeposit(payment);
    return;
  }

  await prisma.payment.updateMany({
    where: { id: payment.id, status: "PENDING" },
    data: {
      status: "FAILED",
      failedReason: `Norvion ${event}`,
    },
  });
}

router.get("/history", requireAuth, async (req, res) => {
  try {
    const userId = (req as AuthRequest).user!.id;
    const payments = await prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return res.json({ success: true, data: { payments } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      error: { message: "Failed to fetch history" },
    });
  }
});

export default router;
