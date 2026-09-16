/**
 * Get Batch Adjustment Data Function
 *
 * Returns a BatchAdjustment with its related batch.
 */

import { prisma } from '@/features/core';
import type { BatchAdjustmentWithBatch } from '@/features/product-expiry/types';

export async function getBatchAdjustmentData(
  id: string,
): Promise<BatchAdjustmentWithBatch | null> {
  return prisma.batchAdjustment.findUnique({
    where: { id },
    include: { batch: true },
  });
}
