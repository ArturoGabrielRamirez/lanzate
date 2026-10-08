/**
 * Get Nearest Expiry Batch Data Function
 *
 * Returns the single active batch with the earliest expiryDate
 * for a given variant + branch combination.
 * Active = quantity > 0 and holdStatus IS NULL.
 * Used by POS to display expiry warnings.
 */


import { prisma } from '@/features/core';
import type { GetNearestExpiryBatchParams } from '@/features/product-expiry/types';

import type { ProductBatch } from '@prisma/client';

export async function getNearestExpiryBatchData({
  variantId,
  branchId,
}: GetNearestExpiryBatchParams): Promise<ProductBatch | null> {
  return prisma.productBatch.findFirst({
    where: {
      variantId,
      branchId,
      quantity: { gt: 0 },
      holdStatus: null,
    },
    orderBy: {
      expiryDate: 'asc',
    },
  });
}
