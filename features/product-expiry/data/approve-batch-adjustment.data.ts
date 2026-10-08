/**
 * Approve Batch Adjustment Data Function
 *
 * Sets status = APPROVED, approvedById, and approvedAt on an adjustment.
 * Supports an optional transaction client for use within atomic operations.
 */


import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import type { ApproveBatchAdjustmentDataInput } from '@/features/product-expiry/types';

import type { BatchAdjustment } from '@prisma/client';

export async function approveBatchAdjustmentData(
  input: ApproveBatchAdjustmentDataInput,
  tx?: PrismaTransactionClient,
): Promise<BatchAdjustment> {
  const client = tx ?? prisma;
  return client.batchAdjustment.update({
    where: { id: input.adjustmentId },
    data: {
      status: 'APPROVED',
      approvedById: input.approvedById,
      approvedAt: input.approvedAt,
      ...(input.newBatchId ? { newBatchId: input.newBatchId } : {}),
    },
  });
}
