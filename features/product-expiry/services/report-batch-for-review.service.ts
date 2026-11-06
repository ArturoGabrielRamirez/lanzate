/**
 * Report Batch For Review Service
 *
 * Creates a BatchAdjustment with status = PENDING.
 * Any authenticated store member with can_manage_stock or owner/admin can report.
 * Guards: storeId ownership check, no duplicate PENDING adjustment per batch.
 *
 * A report that stops sales (lot-under-review.ts) takes the lot out of sale
 * until it is approved or rejected, so units apartadas can't be in it (A8):
 * checked under the lot's stock lock (guardLotUnderReviewData).
 */


import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchAdjustmentData } from '@/features/product-expiry/data/create-batch-adjustment.data';
import { guardLotUnderReviewData } from '@/features/product-expiry/data/guard-lot-under-review.data';
import type { ReportBatchForReviewInput } from '@/features/product-expiry/types';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';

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
    select: { id: true, variantId: true, branchId: true },
  });

  if (!batch) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND);
  }

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    // Locks the lot's stock row first: two reports at once can't both pass the
    // duplicate check, and a sale can't slip between the check and the report
    const fresh = await tx.productBatch.findUniqueOrThrow({
      where: { id: batch.id },
      select: { variantId: true, branchId: true, quantity: true, holdStatus: true },
    });
    await guardLotUnderReviewData(tx, fresh, false);

    // Prevent duplicate PENDING adjustments for the same batch
    const existingPending = await tx.batchAdjustment.findFirst({
      where: { batchId: input.batchId, status: 'PENDING' },
      select: { id: true },
    });

    if (existingPending) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_REPORTED);
    }

    await guardLotUnderReviewData(tx, fresh, blocksSales(input.type));

    return createBatchAdjustmentData(
      {
        batchId: input.batchId,
        type: input.type,
        reportedById: input.reportedById,
        reason: input.reason,
        costAmount: input.costAmount ?? null,
      },
      tx,
    );
  }, STOCK_TRANSACTION_OPTIONS);
}
