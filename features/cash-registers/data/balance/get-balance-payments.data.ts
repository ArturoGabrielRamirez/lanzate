import type { BalanceDataQuery, BalancePaymentRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Get Balance Payments Data
 *
 * The store's captured payments whose `paidAt` falls in the period (spec
 * §4.14 "cobrado por método"), one row each, for `summarizeBalanceFlow`
 * (groups and Argentine days are worked out there).
 *
 * Filters:
 * - branch: a payment with a shift belongs to the shift's branch (the cash
 *   went into that drawer, even for an order of another branch charged at the
 *   counter); one without a shift, to its order's branch;
 * - register and cashier: only payments of a shift of that register or opened
 *   by that person ("sin caja" and online payments belong to neither).
 *
 * Read-only, no lock.
 */
export async function getBalancePaymentsData(query: BalanceDataQuery): Promise<BalancePaymentRow[]> {
  const conditions: Prisma.OrderPaymentWhereInput[] = [
    { status: 'CAPTURED', paidAt: { gte: query.from, lte: query.to }, order: { storeId: query.storeId } },
  ];
  if (query.branchId) {
    conditions.push({
      OR: [{ cashShift: { branchId: query.branchId } }, { cashShiftId: null, order: { branchId: query.branchId } }],
    });
  }
  if (query.registerId || query.cashierUserId) {
    conditions.push({
      cashShift: {
        ...(query.registerId ? { registerId: query.registerId } : {}),
        ...(query.cashierUserId ? { openedByUserId: query.cashierUserId } : {}),
      },
    });
  }

  const payments = await prisma.orderPayment.findMany({
    where: { AND: conditions },
    select: {
      method: true,
      customKey: true,
      methodLabel: true,
      amount: true,
      paidAt: true,
      cashShiftId: true,
      mpPaymentId: true,
      order: { select: { channel: true } },
    },
  });

  return payments.map((payment) => ({
    method: payment.method,
    customKey: payment.customKey,
    methodLabel: payment.methodLabel,
    amount: payment.amount.toNumber(),
    // CAPTURED payments always have it (every path that captures writes it); the filter above excludes null anyway
    paidAt: payment.paidAt ?? query.from,
    cashShiftId: payment.cashShiftId,
    hasMpPaymentId: payment.mpPaymentId !== null,
    channel: payment.order.channel,
  }));
}
