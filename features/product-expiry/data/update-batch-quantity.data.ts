/**
 * Update Batch Quantity Data Function
 *
 * Sets the quantity of a ProductBatch.
 * Accepts an optional Prisma transaction client for atomic operations.
 */

import type { ProductBatch } from '@prisma/client';

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';

export interface UpdateBatchQuantityInput {
  batchId: string;
  quantity: number;
}

export async function updateBatchQuantityData(
  input: UpdateBatchQuantityInput,
  tx?: PrismaTransactionClient,
): Promise<ProductBatch> {
  const client = tx ?? prisma;
  return client.productBatch.update({
    where: { id: input.batchId },
    data: { quantity: input.quantity },
  });
}
