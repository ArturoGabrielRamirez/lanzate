/**
 * Get Unsellable Batch Quantities By Branch Data Function
 *
 * Same as getUnsellableBatchQuantitiesData, for several branches in one query
 * (the storefront's availability across branches, M25). Keyed by
 * `${variantId}:${branchId}`.
 */

import { prisma } from '@/features/core';
import { PENDING_BLOCKING_REPORT_WHERE } from '@/features/product-expiry/utils/lot-under-review';
import { isBatchExpired } from '@/features/product-expiry/utils/plan-batch-movements';

export async function getUnsellableBatchQuantitiesByBranchData(
  variantIds: string[],
  branchIds: string[],
): Promise<Map<string, { held: number; expired: number }>> {
  const result = new Map<string, { held: number; expired: number }>();
  if (variantIds.length === 0 || branchIds.length === 0) return result;

  const lots = await prisma.productBatch.findMany({
    where: { variantId: { in: variantIds }, branchId: { in: branchIds }, quantity: { gt: 0 } },
    select: {
      variantId: true,
      branchId: true,
      quantity: true,
      expiryDate: true,
      holdStatus: true,
      adjustments: { where: PENDING_BLOCKING_REPORT_WHERE, select: { id: true }, take: 1 },
    },
  });

  const today = new Date();
  for (const lot of lots) {
    if (!lot.variantId) continue;
    const key = `${lot.variantId}:${lot.branchId}`;
    const entry = result.get(key) ?? { held: 0, expired: 0 };
    if (lot.holdStatus !== null || lot.adjustments.length > 0) entry.held += lot.quantity;
    else if (isBatchExpired(lot.expiryDate, today)) entry.expired += lot.quantity;
    result.set(key, entry);
  }

  return result;
}
