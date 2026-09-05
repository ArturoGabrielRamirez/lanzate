/**
 * Get Batch Adjustment Data Function
 *
 * Returns a BatchAdjustment with its related batch.
 */

import type { Prisma } from '@prisma/client';

import { prisma } from '@/features/core';

export type BatchAdjustmentWithBatch = Prisma.BatchAdjustmentGetPayload<{
  include: { batch: true };
}>;

export async function getBatchAdjustmentData(
  id: string,
): Promise<BatchAdjustmentWithBatch | null> {
  return prisma.batchAdjustment.findUnique({
    where: { id },
    include: { batch: true },
  });
}
