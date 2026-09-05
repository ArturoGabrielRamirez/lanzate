/**
 * Report Batch For Review Service
 *
 * Creates a BatchAdjustment with status = PENDING.
 * Any authenticated store member with can_manage_stock or owner/admin can report.
 */

import type { BatchAdjustment } from '@prisma/client';

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchAdjustmentData } from '@/features/product-expiry/data/create-batch-adjustment.data';
import type { BatchAdjustmentType } from '@/features/product-expiry/types';

export interface ReportBatchForReviewInput {
  batchId: string;
  type: BatchAdjustmentType;
  reportedById: string;
  reason: string;
  costAmount?: number | null;
  isOwnerOrHasManageStock: boolean;
}

export async function reportBatchForReviewService(
  input: ReportBatchForReviewInput,
): Promise<BatchAdjustment> {
  if (!input.isOwnerOrHasManageStock) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  return createBatchAdjustmentData({
    batchId: input.batchId,
    type: input.type,
    reportedById: input.reportedById,
    reason: input.reason,
    costAmount: input.costAmount ?? null,
  });
}
