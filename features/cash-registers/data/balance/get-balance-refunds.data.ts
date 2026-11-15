import type { BalanceDataQuery, BalanceRefundRow } from '@/features/cash-registers/types/cash-registers.types';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Get Balance Refunds Data
 *
 * The store's succeeded refunds processed in the period (spec §4.14
 * "devoluciones", by `processedAt`), one row each, with what tells their
 * medium apart (`classifyBalanceRefund`).
 *
 * Filters, same rule as the payments: a refund out of a shift's drawer
 * belongs to the shift's branch, any other to its order's branch; the register
 * and cashier filters keep only the refunds out of a shift of that register or
 * person (the drawer ones: nothing else has a shift).
 *
 * Read-only, no lock.
 */
export async function getBalanceRefundsData(query: BalanceDataQuery): Promise<BalanceRefundRow[]> {
  const conditions: Prisma.OrderRefundWhereInput[] = [
    { status: 'SUCCEEDED', processedAt: { gte: query.from, lte: query.to }, order: { storeId: query.storeId } },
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

  const refunds = await prisma.orderRefund.findMany({
    where: { AND: conditions },
    select: {
      amount: true,
      cashSource: true,
      mpRefundId: true,
      payment: { select: { mpPaymentId: true } },
    },
  });

  return refunds.map((refund) => ({
    amount: refund.amount.toNumber(),
    cashSource: refund.cashSource,
    isMercadoPago: refund.mpRefundId !== null || (refund.payment?.mpPaymentId ?? null) !== null,
  }));
}
