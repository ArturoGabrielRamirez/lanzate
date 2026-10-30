/**
 * Get Unsellable Batch Quantities Data Function
 *
 * Per variant at a branch: units in lots on hold (PENDING_CREDIT), units in
 * expired lots (not on hold), and all units in lots (`total`, to tell how much
 * stock has no lot behind it — M9). Both are part of stock (stock = SUM(lots)) but
 * not freely sellable — see computeSellableStock (point 11). Only meaningful
 * for products that track expiry; other variants simply have no lots.
 */

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import { isBatchExpired } from '@/features/product-expiry/utils/plan-batch-movements';

export async function getUnsellableBatchQuantitiesData(
  variantIds: string[],
  branchId: string,
  tx?: PrismaTransactionClient,
): Promise<Map<string, { held: number; expired: number; total: number }>> {
  const result = new Map<string, { held: number; expired: number; total: number }>();
  if (variantIds.length === 0) return result;

  const lots = await (tx ?? prisma).productBatch.findMany({
    where: { variantId: { in: variantIds }, branchId, quantity: { gt: 0 } },
    select: { variantId: true, quantity: true, expiryDate: true, holdStatus: true },
  });

  const today = new Date();
  for (const lot of lots) {
    if (!lot.variantId) continue;
    const entry = result.get(lot.variantId) ?? { held: 0, expired: 0, total: 0 };
    entry.total += lot.quantity;
    if (lot.holdStatus !== null) entry.held += lot.quantity;
    else if (isBatchExpired(lot.expiryDate, today)) entry.expired += lot.quantity;
    result.set(lot.variantId, entry);
  }

  return result;
}
