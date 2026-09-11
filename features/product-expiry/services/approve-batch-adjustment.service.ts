/**
 * Approve Batch Adjustment Service
 *
 * Owner/admin role check; loads adjustment + batch; throws if already APPROVED.
 * Executes side-effects inside a Prisma transaction:
 * - PERDIDA_TOTAL: zeroes batch quantity
 * - RECLAMO_PROVEEDOR: marks batch with PENDING_CREDIT holdStatus
 * - RENOVADO: closes original batch (quantity = 0), creates new replacement batch
 *
 * BatchAdjustment records are immutable after approval — never re-approved.
 */

import type { BatchAdjustment } from '@prisma/client';

import { prisma } from '@/features/core';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { approveBatchAdjustmentData } from '@/features/product-expiry/data/approve-batch-adjustment.data';
import { getBatchAdjustmentData } from '@/features/product-expiry/data/get-batch-adjustment.data';
import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import { updateBatchHoldStatusData } from '@/features/product-expiry/data/update-batch-hold-status.data';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { PrismaTransactionClient } from '@/features/global/types';

export interface ApproveBatchAdjustmentServiceInput {
  adjustmentId: string;
  approvedById: string;
  isOwnerOrAdmin: boolean;
  /** RENOVADO only — overrides the original batch values */
  newExpiryDate?: Date | null;
  newQuantity?: number | null;
}

export async function approveBatchAdjustmentService(
  input: ApproveBatchAdjustmentServiceInput,
): Promise<BatchAdjustment> {
  // Role check: only owner or admin can approve
  if (!input.isOwnerOrAdmin) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // Load the adjustment and its batch
  const adjustment = await getBatchAdjustmentData(input.adjustmentId);

  if (!adjustment) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.ADJUSTMENT_NOT_FOUND);
  }

  // Immutability check — no re-approval
  if (adjustment.status === 'APPROVED') {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_APPROVED);
  }

  const approvedAt = new Date();

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    let newBatchId: string | undefined;

    if (adjustment.type === BatchAdjustmentType.PERDIDA_TOTAL) {
      // Side-effect: zero out batch quantity
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);

    } else if (adjustment.type === BatchAdjustmentType.RECLAMO_PROVEEDOR) {
      // Side-effect: mark batch as pending supplier credit
      await updateBatchHoldStatusData(
        { batchId: adjustment.batchId, holdStatus: 'PENDING_CREDIT' },
        tx,
      );

    } else if (adjustment.type === BatchAdjustmentType.RENOVADO) {
      // Side-effect: close original batch and create replacement
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);

      const originalBatch = adjustment.batch;
      const newBatch = await createBatchData(
        {
          storeId: originalBatch.storeId,
          productId: originalBatch.productId,
          variantId: originalBatch.variantId,
          branchId: originalBatch.branchId,
          batchCode: originalBatch.batchCode
            ? `${originalBatch.batchCode}-R`
            : null,
          quantity: input.newQuantity ?? originalBatch.quantity,
          expiryDate: input.newExpiryDate ?? originalBatch.expiryDate,
          receivedAt: new Date(),
        },
        tx,
      );
      newBatchId = newBatch.id;
    }

    // Mark adjustment as APPROVED (immutable after this point)
    return approveBatchAdjustmentData(
      {
        adjustmentId: input.adjustmentId,
        approvedById: input.approvedById,
        approvedAt,
        newBatchId,
      },
      tx,
    );
  });
}
