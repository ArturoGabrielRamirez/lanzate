/**
 * Create Batch Adjustment Data Function
 *
 * Creates a new BatchAdjustment with status = PENDING.
 * Called when an employee reports a batch for review.
 */

import type { BatchAdjustment, BatchAdjustmentType } from '@prisma/client';

import { prisma } from '@/features/core';

export interface CreateBatchAdjustmentInput {
  batchId: string;
  type: BatchAdjustmentType;
  reportedById: string;
  reason: string;
  costAmount?: number | null;
}

export async function createBatchAdjustmentData(
  input: CreateBatchAdjustmentInput,
): Promise<BatchAdjustment> {
  return prisma.batchAdjustment.create({
    data: {
      batchId: input.batchId,
      type: input.type,
      reportedById: input.reportedById,
      reason: input.reason,
      costAmount: input.costAmount ?? null,
    },
  });
}
