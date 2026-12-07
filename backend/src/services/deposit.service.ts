import type { Payment } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { decimal, toNumber } from "../utils/money";
import { NotificationType } from "@prisma/client";
import { notifyUser } from "../utils/wallet";

export async function creditDeposit(payment: Payment) {
  const amount = toNumber(payment.amount);

  const credited = await prisma.$transaction(async (tx) => {
    const claim = await tx.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    if (claim.count !== 1) return false;

    const wallet = await tx.wallet.upsert({
      where: { userId: payment.userId },
      create: { userId: payment.userId, balance: decimal(amount) },
      update: { balance: { increment: decimal(amount) } },
    });

    const updated = await tx.wallet.findUniqueOrThrow({ where: { userId: payment.userId } });

    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: "CREDIT",
        reason: "DEPOSIT",
        amount: decimal(amount),
        balanceAfter: updated.balance,
        paymentId: payment.id,
        actorUserId: payment.userId,
        description: "Deposit via M-Pesa Norvion",
      },
    });
    return true;
  });

  if (!credited) return { alreadyProcessed: true };

  await notifyUser(
    payment.userId,
    "Deposit successful",
    `Your deposit of KES ${amount.toFixed(2)} was successful.`,
    NotificationType.PAYMENT
  );

  return { alreadyProcessed: false, amount };
}
