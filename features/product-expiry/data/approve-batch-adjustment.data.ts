/**
 * Approve Batch Adjustment Data Function
 *
 * Sets status = APPROVED, approvedById, and approvedAt on an adjustment.
 * Supports an optional transaction client for use within atomic operations.
 */

import type { BatchAdjustment } from '@prisma/client';

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';

export interface ApproveBatchAdjustmentInput {
  adjustmentId: string;
  approvedById: string;
  approvedAt: Date;
  newBatchId?: string | null;
}

export async function approveBatchAdjustmentData(
  input: ApproveBatchAdjustmentInput,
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
