/**
 * Create Batch Adjustment Data Function
 *
 * Creates a new BatchAdjustment with status = PENDING.
 * Called when an employee reports a batch for review.
 */


import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import type { CreateBatchAdjustmentInput } from '@/features/product-expiry/types';

import type { BatchAdjustment } from '@prisma/client';

export async function createBatchAdjustmentData(
  input: CreateBatchAdjustmentInput,
  tx?: PrismaTransactionClient,
): Promise<BatchAdjustment> {
  return (tx ?? prisma).batchAdjustment.create({
    data: {
      batchId: input.batchId,
      type: input.type,
      reportedById: input.reportedById,
      reason: input.reason,
      costAmount: input.costAmount ?? null,
    },
  });
}
