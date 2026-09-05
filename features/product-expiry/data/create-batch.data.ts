/**
 * Create Batch Data Function
 *
 * Creates a new ProductBatch row in the database.
 */

import type { ProductBatch } from '@prisma/client';

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';

export interface CreateBatchInput {
  storeId: string;
  productId: string;
  variantId?: string | null;
  branchId: string;
  batchCode?: string | null;
  quantity: number;
  expiryDate: Date;
  receivedAt: Date;
}

export async function createBatchData(
  input: CreateBatchInput,
  tx?: PrismaTransactionClient,
): Promise<ProductBatch> {
  const client = tx ?? prisma;
  return client.productBatch.create({
    data: {
      storeId: input.storeId,
      productId: input.productId,
      variantId: input.variantId ?? null,
      branchId: input.branchId,
      batchCode: input.batchCode ?? null,
      quantity: input.quantity,
      expiryDate: input.expiryDate,
      receivedAt: input.receivedAt,
    },
  });
}
