/**
 * Reject Batch Adjustment Service (bloque 4, M13)
 *
 * Closes a PENDING lot report without applying it: status REJECTED, with who,
 * when and why. Two ways in:
 * - REJECT: an owner or approver turns it down; the reason is required.
 * - WITHDRAW: whoever reported it takes it back; the reason is optional.
 *
 * Nothing moves: no stock, no lot, no movement — the report never applied.
 * A lot under review becomes sellable again at once, and can be reported again.
 *
 * Takes the lot's stock lock and re-reads the report under it, like the
 * approval does, so a reject and an approve at the same time apply only one.
 */

import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getBatchAdjustmentData } from '@/features/product-expiry/data/get-batch-adjustment.data';
import { guardLotUnderReviewData } from '@/features/product-expiry/data/guard-lot-under-review.data';
import type { RejectBatchAdjustmentServiceInput } from '@/features/product-expiry/types';
import { reportClosedMessage } from '@/features/product-expiry/utils/report-closed-message';

import type { BatchAdjustment } from '@prisma/client';

export async function rejectBatchAdjustmentService(input: RejectBatchAdjustmentServiceInput): Promise<BatchAdjustment> {
  const adjustment = await getBatchAdjustmentData(input.adjustmentId);

  if (!adjustment || adjustment.batch.storeId !== input.storeId) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.ADJUSTMENT_NOT_FOUND);
  }

  const reason = input.reason?.trim() || null;
  if (input.mode === 'REJECT') {
    if (!input.isOwnerOrAdmin) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    if (!reason) throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.REJECTION_REASON_REQUIRED);
  } else if (adjustment.reportedById !== input.userId) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.REPORT_NOT_YOURS);
  }

  if (adjustment.status !== 'PENDING') {
    throw new Error(reportClosedMessage(adjustment.status));
  }

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await guardLotUnderReviewData(tx, adjustment.batch, false);

    const fresh = await tx.batchAdjustment.findUniqueOrThrow({ where: { id: input.adjustmentId }, select: { status: true } });
    if (fresh.status !== 'PENDING') throw new Error(reportClosedMessage(fresh.status));

    return tx.batchAdjustment.update({
      where: { id: input.adjustmentId },
      data: { status: 'REJECTED', rejectedById: input.userId, rejectedAt: new Date(), rejectionReason: reason },
    });
  }, STOCK_TRANSACTION_OPTIONS);
}
