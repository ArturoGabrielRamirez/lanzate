/**
 * Update Batch Adjustment Report Service
 *
 * Edits a PENDING BatchAdjustment (type/reason/costAmount) — the "Editar
 * reporte" action, for reports the employee filed but the owner/admin hasn't
 * approved yet. Once approved, a BatchAdjustment is immutable (see
 * approve-batch-adjustment.service.ts); that invariant is enforced here by
 * rejecting any adjustment whose status isn't PENDING (approved or rejected).
 *
 * Changing the type to one that stops sales takes the lot out of sale, so the
 * units apartadas rule applies (A8, guardLotUnderReviewData).
 */


import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getBatchAdjustmentData } from '@/features/product-expiry/data/get-batch-adjustment.data';
import { guardLotUnderReviewData } from '@/features/product-expiry/data/guard-lot-under-review.data';
import { updateBatchAdjustmentReportData } from '@/features/product-expiry/data/update-batch-adjustment-report.data';
import type { UpdateBatchAdjustmentReportServiceInput } from '@/features/product-expiry/types';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';
import { reportClosedMessage } from '@/features/product-expiry/utils/report-closed-message';

import type { BatchAdjustment } from '@prisma/client';

export async function updateBatchAdjustmentReportService(
  input: UpdateBatchAdjustmentReportServiceInput,
): Promise<BatchAdjustment> {
  if (!input.isOwnerOrHasManageStock) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  const adjustment = await getBatchAdjustmentData(input.adjustmentId);

  if (!adjustment) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.ADJUSTMENT_NOT_FOUND);
  }

  // Ownership check — prevent IDOR across stores
  if (adjustment.batch.storeId !== input.storeId) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // Only a PENDING report is editable — an approved one already executed its
  // side-effects and is immutable from this point on.
  if (adjustment.status !== 'PENDING') {
    throw new Error(reportClosedMessage(adjustment.status));
  }

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    // Under the lot's stock lock: re-check it is still pending, and if the new
    // type stops sales where the old one didn't, units apartadas can't be in it (A8)
    const fresh = await tx.batchAdjustment.findUniqueOrThrow({
      where: { id: input.adjustmentId },
      select: { status: true, type: true, batch: { select: { variantId: true, branchId: true, quantity: true, holdStatus: true } } },
    });
    if (fresh.status !== 'PENDING') throw new Error(reportClosedMessage(fresh.status));
    await guardLotUnderReviewData(tx, fresh.batch, blocksSales(input.type) && !blocksSales(fresh.type));

    return updateBatchAdjustmentReportData(
      {
        adjustmentId: input.adjustmentId,
        type: input.type,
        reason: input.reason,
        costAmount: input.costAmount ?? null,
      },
      tx,
    );
  }, STOCK_TRANSACTION_OPTIONS);
}
