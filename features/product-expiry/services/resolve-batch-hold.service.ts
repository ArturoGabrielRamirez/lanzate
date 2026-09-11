/**
 * Resolve Batch Hold Service
 *
 * Clears the holdStatus of a batch that is in PENDING_CREDIT state,
 * indicating that the supplier credit has been received.
 * Only owner or admin can perform this operation.
 */

import type { ProductBatch } from '@prisma/client';

import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { updateBatchHoldStatusData } from '@/features/product-expiry/data/update-batch-hold-status.data';

export interface ResolveBatchHoldServiceInput {
  batchId: string;
  isOwnerOrAdmin: boolean;
}

export async function resolveBatchHoldService(
  input: ResolveBatchHoldServiceInput,
): Promise<ProductBatch> {
  if (!input.isOwnerOrAdmin) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  const batch = await prisma.productBatch.findUnique({
    where: { id: input.batchId },
    select: { id: true, holdStatus: true },
  });

  if (!batch) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  return updateBatchHoldStatusData({ batchId: input.batchId, holdStatus: null });
}
