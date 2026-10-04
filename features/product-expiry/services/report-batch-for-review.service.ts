/**
 * Report Batch For Review Service
 *
 * Creates a BatchAdjustment with status = PENDING.
 * Any authenticated store member with can_manage_stock or owner/admin can report.
 * Guards: storeId ownership check, no duplicate PENDING adjustment per batch.
 */


import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchAdjustmentData } from '@/features/product-expiry/data/create-batch-adjustment.data';
import type { ReportBatchForReviewInput } from '@/features/product-expiry/types';

import type { BatchAdjustment } from '@prisma/client';

export async function reportBatchForReviewService(
  input: ReportBatchForReviewInput,
): Promise<BatchAdjustment> {
  if (!input.isOwnerOrHasManageStock) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // Ownership check — verify batch belongs to this store (prevents IDOR)
  const batch = await prisma.productBatch.findUnique({
    where: { id: input.batchId, storeId: input.storeId },
    select: { id: true },
  });

  if (!batch) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  // Prevent duplicate PENDING adjustments for the same batch
  const existingPending = await prisma.batchAdjustment.findFirst({
    where: { batchId: input.batchId, status: 'PENDING' },
    select: { id: true },
  });

  if (existingPending) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_REPORTED);
  }

  return createBatchAdjustmentData({
    batchId: input.batchId,
    type: input.type,
    reportedById: input.reportedById,
    reason: input.reason,
    costAmount: input.costAmount ?? null,
  });
}
