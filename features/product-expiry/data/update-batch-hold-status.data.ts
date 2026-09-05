/**
 * Update Batch Hold Status Data Function
 *
 * Sets the holdStatus of a ProductBatch.
 * Accepts an optional Prisma transaction client for atomic operations.
 */

import type { BatchHoldStatus, ProductBatch } from '@prisma/client';

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';

export interface UpdateBatchHoldStatusInput {
  batchId: string;
  holdStatus: BatchHoldStatus | null;
}

export async function updateBatchHoldStatusData(
  input: UpdateBatchHoldStatusInput,
  tx?: PrismaTransactionClient,
): Promise<ProductBatch> {
  const client = tx ?? prisma;
  return client.productBatch.update({
    where: { id: input.batchId },
    data: { holdStatus: input.holdStatus },
  });
}
