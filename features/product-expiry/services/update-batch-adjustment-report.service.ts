/**
 * Update Batch Adjustment Report Service
 *
 * Edits a PENDING BatchAdjustment (type/reason/costAmount) — the "Editar
 * reporte" action, for reports the employee filed but the owner/admin hasn't
 * approved yet. Once approved, a BatchAdjustment is immutable (see
 * approve-batch-adjustment.service.ts); that invariant is enforced here by
 * rejecting any adjustment whose status isn't PENDING.
 */


import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getBatchAdjustmentData } from '@/features/product-expiry/data/get-batch-adjustment.data';
import { updateBatchAdjustmentReportData } from '@/features/product-expiry/data/update-batch-adjustment-report.data';
import type { UpdateBatchAdjustmentReportServiceInput } from '@/features/product-expiry/types';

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
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_APPROVED);
  }

  return updateBatchAdjustmentReportData({
    adjustmentId: input.adjustmentId,
    type: input.type,
    reason: input.reason,
    costAmount: input.costAmount ?? null,
  });
}
