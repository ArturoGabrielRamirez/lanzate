/**
 * Approve Batch Adjustment Service
 *
 * Owner/admin role check; loads adjustment + batch; throws if already APPROVED.
 * Executes side-effects inside a Prisma transaction:
 * - PERDIDA_TOTAL: zeroes batch quantity, creates no financial record
 * - RECLAMO_PROVEEDOR: marks batch with PENDING_CREDIT holdStatus
 * - RENOVADO: closes original batch (quantity = 0), creates new replacement batch
 * - CARGA_ERRONEA: zeroes batch quantity (same inventory deduction as PERDIDA_TOTAL),
 *   but no costAmount/financial record is created — the batch never existed economically
 * - CORRECCION_CANTIDAD: sets batch quantity to the approver-entered corrected value,
 *   without closing/replacing the batch — the only type that edits quantity in place
 *
 * BatchAdjustment records are immutable after approval — never re-approved.
 */


import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { approveBatchAdjustmentData } from '@/features/product-expiry/data/approve-batch-adjustment.data';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { getBatchAdjustmentData } from '@/features/product-expiry/data/get-batch-adjustment.data';
import { updateBatchHoldStatusData } from '@/features/product-expiry/data/update-batch-hold-status.data';
import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ApproveBatchAdjustmentServiceInput } from '@/features/product-expiry/types';

import { Prisma, type BatchAdjustment } from '@prisma/client';

/**
 * Resyncs VariantInventory to SUM(active batches) for a variant+branch after
 * a batch's quantity changed. Locks the VariantInventory row (FOR UPDATE)
 * before reading the batch aggregate so this transaction serializes against
 * any concurrent sale/batch operation on the same variant+branch instead of
 * overwriting it with a stale SUM (docs/inventory-batches-expiry.md hallazgo 2).
 */
async function resyncVariantInventoryFromBatches(
  tx: PrismaTransactionClient,
  variantId: string,
  branchId: string,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`,
  );

  const { _sum } = await tx.productBatch.aggregate({
    where: { variantId, branchId, quantity: { gt: 0 } },
    _sum: { quantity: true },
  });
  await tx.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    update: { quantity: _sum.quantity ?? 0 },
    create: { variantId, branchId, quantity: _sum.quantity ?? 0 },
  });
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

  // Ownership check — prevent IDOR across stores
  if (adjustment.batch.storeId !== input.storeId) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // Immutability check — no re-approval
  if (adjustment.status === 'APPROVED') {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_ALREADY_APPROVED);
  }

  // Archived-branch guard — if the batch's branch was archived (transfer or
  // discard, see delete-branch.service.ts / transfer-main-and-delete-branch.service.ts)
  // while this adjustment was still PENDING, the batch this adjustment targets
  // has already been zeroed (discard) or reassigned to another branch
  // (transfer). Approving it now would re-run side-effects (zero quantity,
  // set holdStatus, create a replacement batch) on data the archive flow
  // already moved — reject explicitly instead.
  // (docs/inventory-branch-archive.md, hallazgo 6)
  if (adjustment.batch.branch?.deletedAt) {
    throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_ARCHIVED);
  }

  const approvedAt = new Date();

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    let newBatchId: string | undefined;

    if (adjustment.type === BatchAdjustmentType.PERDIDA_TOTAL) {
      // Side-effect: zero out batch quantity
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);

      // Sync VariantInventory: batch is now zeroed
      if (adjustment.batch.variantId) {
        await resyncVariantInventoryFromBatches(tx, adjustment.batch.variantId, adjustment.batch.branchId);
      }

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

      // Sync VariantInventory: old batch zeroed + new batch created
      if (originalBatch.variantId) {
        await resyncVariantInventoryFromBatches(tx, originalBatch.variantId, originalBatch.branchId);
      }

    } else if (adjustment.type === BatchAdjustmentType.CARGA_ERRONEA) {
      // Side-effect: zero out batch quantity — same inventory deduction as PERDIDA_TOTAL.
      // No financial record is created: the batch was entered by mistake and never
      // existed economically, so costAmount stays null.
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);

      // Sync VariantInventory down by the original batch quantity
      if (adjustment.batch.variantId) {
        await resyncVariantInventoryFromBatches(tx, adjustment.batch.variantId, adjustment.batch.branchId);
      }

    } else if (adjustment.type === BatchAdjustmentType.CORRECCION_CANTIDAD) {
      // Side-effect: set batch quantity to the approver-entered corrected value.
      // Unlike every other type, this does NOT zero/close/replace the batch —
      // it edits the existing one in place, which is the whole point of this type.
      if (input.newQuantity == null) {
        throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.CORRECTED_QUANTITY_REQUIRED);
      }
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: input.newQuantity }, tx);

      // Sync VariantInventory to the corrected quantity
      if (adjustment.batch.variantId) {
        await resyncVariantInventoryFromBatches(tx, adjustment.batch.variantId, adjustment.batch.branchId);
      }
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
