import { getShiftMoneyLinesData } from '@/features/cash-registers/data/get-shift-money-lines.data';
import type { CashShiftSummary } from '@/features/cash-registers/types/cash-registers.types';
import { computeShiftExpected } from '@/features/cash-registers/utils/compute-shift-expected';
import { prisma } from '@/lib/prisma';

/**
 * Get Cash Shift Summary Data
 *
 * Read-only, no lock (spec §4.4): the actor's own open shift at this store,
 * with every sum always computed. `getMyCashShiftAction` strips the sums for
 * a blind cashier with `applyBlindVisibility` — this function always answers
 * the full picture.
 */
export async function getCashShiftSummaryData(storeId: string, userId: string): Promise<CashShiftSummary | null> {
  const shift = await prisma.cashShift.findFirst({
    where: { storeId, openedByUserId: userId, status: 'OPEN' },
    select: {
      id: true,
      openedAt: true,
      openingCountedCash: true,
      registerId: true,
      register: { select: { id: true, name: true } },
      branch: { select: { id: true, name: true } },
    },
  });
  if (!shift) return null;

  const [salesCount, movements, pendingSupplierPayments, moneyLines] = await Promise.all([
    prisma.orderPayment
      .groupBy({ by: ['orderId'], where: { cashShiftId: shift.id, status: 'CAPTURED' } })
      .then((rows) => rows.length),
    prisma.cashMovement.findMany({
      where: { shiftId: shift.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        category: true,
        amount: true,
        reason: true,
        createdAt: true,
        createdByUserId: true,
        voidedAt: true,
        // The POS movement list (stage 10): supplier, "registrado al cierre", why it was voided
        supplierName: true,
        recordedAfterReveal: true,
        voidReason: true,
      },
    }),
    prisma.cashSupplierPayment.findMany({
      where: { registerId: shift.registerId, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, supplierName: true, assignedAmount: true, note: true, createdAt: true },
    }),
    getShiftMoneyLinesData(shift.id, shift.openingCountedCash.toNumber()),
  ]);

  const expected = computeShiftExpected(moneyLines);

  return {
    shiftId: shift.id,
    register: shift.register,
    branch: shift.branch,
    openedAt: shift.openedAt,
    salesCount,
    movements: movements.map((movement) => ({
      id: movement.id,
      type: movement.type,
      category: movement.category,
      amount: movement.amount.toNumber(),
      reason: movement.reason,
      createdAt: movement.createdAt,
      createdByUserId: movement.createdByUserId,
      voidedAt: movement.voidedAt,
      supplierName: movement.supplierName,
      recordedAfterReveal: movement.recordedAfterReveal,
      voidReason: movement.voidReason,
    })),
    pendingSupplierPayments: pendingSupplierPayments.map((payment) => ({
      id: payment.id,
      supplierName: payment.supplierName,
      assignedAmount: payment.assignedAmount.toNumber(),
      note: payment.note,
      createdAt: payment.createdAt,
    })),
    expected,
    collectedByMethod: [
      {
        method: 'CASH',
        customKey: null,
        methodLabel: null,
        mpVerified: false,
        collected: moneyLines.cashCollected,
        refunded: moneyLines.cashRefundedFromDrawer,
      },
      ...moneyLines.otherMethodLines,
    ],
    movementsTotal: { income: moneyLines.movementsIncome, expense: moneyLines.movementsExpense },
  };
}
