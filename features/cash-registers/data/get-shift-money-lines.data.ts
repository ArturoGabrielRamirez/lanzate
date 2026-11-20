import { CashMovementType } from '@prisma/client';

import type { ShiftMoneyLines, ShiftMoneyMethodLine } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

/**
 * Get Shift Money Lines Data
 *
 * Raw sums for `computeShiftExpected` (spec §4.0 "Esperado de efectivo"):
 * read-only, no lock (same note as `get-cash-shift-summary.data.ts`).
 *
 * CASH is kept apart from the other methods (see `ShiftMoneyLines`): its
 * refund comes out of whoever processes it CURRENT shift's drawer, which can
 * be a different shift than the one that collected the original payment — so
 * it is never looked up by joining through the payment.
 *
 * Methods other than CASH key by `method + customKey`, splitting MERCADOPAGO
 * into two keys (`mpVerified`): payments confirmed against MP (`mpPaymentId`
 * set, "verificado por MP", never declared) and ones confirmed without a
 * number (an alias transfer, declarable like any other manual method). Their
 * `refunded` is informational: Mercado Pago reversals (§4.11) of payments
 * collected in this shift, found through the payment (a reversal never
 * carries its own `cashShiftId`).
 */
export async function getShiftMoneyLinesData(shiftId: string, openingCountedCash: number): Promise<ShiftMoneyLines> {
  const [cashCollected, cashRefundedFromDrawer, nonCashPayments, mpVerifiedPayments, mpUnverifiedPayments, refundsOfShiftPayments, movementsIncome, movementsExpense] =
    await Promise.all([
      prisma.orderPayment.aggregate({
        where: { cashShiftId: shiftId, status: 'CAPTURED', method: 'CASH' },
        _sum: { amount: true },
      }),
      prisma.orderRefund.aggregate({
        where: { status: 'SUCCEEDED', cashShiftId: shiftId, cashSource: 'CASH_DRAWER' },
        _sum: { amount: true },
      }),
      prisma.orderPayment.groupBy({
        by: ['method', 'customKey', 'methodLabel'],
        where: { cashShiftId: shiftId, status: 'CAPTURED', method: { notIn: ['CASH', 'MERCADOPAGO'] } },
        _sum: { amount: true },
      }),
      prisma.orderPayment.aggregate({
        where: { cashShiftId: shiftId, status: 'CAPTURED', method: 'MERCADOPAGO', mpPaymentId: { not: null } },
        _sum: { amount: true },
      }),
      prisma.orderPayment.groupBy({
        by: ['customKey', 'methodLabel'],
        where: { cashShiftId: shiftId, status: 'CAPTURED', method: 'MERCADOPAGO', mpPaymentId: null },
        _sum: { amount: true },
      }),
      prisma.orderRefund.findMany({
        where: { status: 'SUCCEEDED', payment: { cashShiftId: shiftId, method: { not: 'CASH' } } },
        select: { amount: true, payment: { select: { method: true, customKey: true, methodLabel: true, mpPaymentId: true } } },
      }),
      prisma.cashMovement.aggregate({
        where: { shiftId, voidedAt: null, type: CashMovementType.INCOME },
        _sum: { amount: true },
      }),
      prisma.cashMovement.aggregate({
        where: { shiftId, voidedAt: null, type: CashMovementType.EXPENSE, category: { not: 'CLOSING_WITHDRAWAL' } },
        _sum: { amount: true },
      }),
    ]);

  // method + customKey + mpVerified → refunded total
  const refundedByKey = new Map<string, number>();
  for (const refund of refundsOfShiftPayments) {
    if (!refund.payment) continue;
    const mpVerified = refund.payment.method === 'MERCADOPAGO' && refund.payment.mpPaymentId !== null;
    const key = `${refund.payment.method}:${refund.payment.customKey ?? ''}:${mpVerified ? 1 : 0}`;
    refundedByKey.set(key, (refundedByKey.get(key) ?? 0) + refund.amount.toNumber());
  }

  const otherMethodLines: ShiftMoneyMethodLine[] = [];

  for (const row of nonCashPayments) {
    const key = `${row.method}:${row.customKey ?? ''}:0`;
    otherMethodLines.push({
      method: row.method,
      customKey: row.customKey,
      methodLabel: row.methodLabel,
      mpVerified: false,
      collected: row._sum.amount?.toNumber() ?? 0,
      refunded: refundedByKey.get(key) ?? 0,
    });
  }

  const mpVerifiedKey = 'MERCADOPAGO::1';
  const mpVerifiedCollected = mpVerifiedPayments._sum.amount?.toNumber() ?? 0;
  const mpVerifiedRefunded = refundedByKey.get(mpVerifiedKey) ?? 0;
  if (mpVerifiedCollected !== 0 || mpVerifiedRefunded !== 0) {
    otherMethodLines.push({
      method: 'MERCADOPAGO',
      customKey: null,
      methodLabel: null,
      mpVerified: true,
      collected: mpVerifiedCollected,
      refunded: mpVerifiedRefunded,
    });
  }

  for (const row of mpUnverifiedPayments) {
    const key = `MERCADOPAGO:${row.customKey ?? ''}:0`;
    otherMethodLines.push({
      method: 'MERCADOPAGO',
      customKey: row.customKey,
      methodLabel: row.methodLabel,
      mpVerified: false,
      collected: row._sum.amount?.toNumber() ?? 0,
      refunded: refundedByKey.get(key) ?? 0,
    });
  }

  return {
    openingCountedCash,
    cashCollected: cashCollected._sum.amount?.toNumber() ?? 0,
    cashRefundedFromDrawer: cashRefundedFromDrawer._sum.amount?.toNumber() ?? 0,
    movementsIncome: movementsIncome._sum.amount?.toNumber() ?? 0,
    movementsExpense: movementsExpense._sum.amount?.toNumber() ?? 0,
    otherMethodLines,
  };
}
