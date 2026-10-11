/**
 * Get Batch Adjustment Data Function
 *
 * Returns a BatchAdjustment with its related batch, including the batch's
 * branch — approveBatchAdjustmentService needs branch.deletedAt to detect an
 * archived branch before re-running approval side-effects on a batch the
 * archive flow already zeroed (discard) or moved (transfer).
 * (docs/inventory-branch-archive.md, hallazgo 6)
 */

import { prisma } from '@/features/core';
import type { BatchAdjustmentWithBatch } from '@/features/product-expiry/types';

export async function getBatchAdjustmentData(
  id: string,
): Promise<BatchAdjustmentWithBatch | null> {
  return prisma.batchAdjustment.findUnique({
    where: { id },
    include: { batch: { include: { branch: true } } },
  });
}
