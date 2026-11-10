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
 *
 * Stock follows each lot change by its difference, with a movement in the
 * history (A10) — never reset to SUM(lots). Units apartadas by online orders
 * or POS señas can't leave: a loss, entry error, lower correction or renewal,
 * or putting a lot on supplier claim (A7), is rejected when what is left
 * wouldn't cover them (A8, assertReservationsCoveredData). Inside the transaction the stock
 * row is locked first, then the lot and the adjustment are re-read under that
 * lock: a sale at the same time can't leave the approval on an old quantity,
 * and two approvals of the same report can't both apply it.
 *
 * Before the stock row, the lot's branch (lockBatchLocationData → branch
 * FOR KEY SHARE → variant → stock, sales-bajo-stock-lock-order.md): a transfer
 * or a branch close at the same instant can't deadlock with it, and the lot's
 * variant and branch, read outside the transaction, are checked again under
 * that lock — a branch closed meanwhile rejects instead of moving the stock of
 * a branch the lot already left.
 */


import { prisma } from '@/features/core';
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants';
import type { PrismaTransactionClient } from '@/features/global/types';
import { BATCH_STOCK_MOVEMENT_REASONS } from '@/features/product-expiry/constants';
import type { BatchStockMovementReason } from '@/features/product-expiry/constants';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { applyBatchStockDeltaData } from '@/features/product-expiry/data/apply-batch-stock-delta.data';
import { approveBatchAdjustmentData } from '@/features/product-expiry/data/approve-batch-adjustment.data';
import { assertReservationsCoveredData } from '@/features/product-expiry/data/assert-reservations-covered.data';
import { createBatchData } from '@/features/product-expiry/data/create-batch.data';
import { getBatchAdjustmentData } from '@/features/product-expiry/data/get-batch-adjustment.data';
import { lockBatchLocationData } from '@/features/product-expiry/data/lock-batch-location.data';
import { lockBatchStockRowData } from '@/features/product-expiry/data/lock-batch-stock-row.data';
import { updateBatchHoldStatusData } from '@/features/product-expiry/data/update-batch-hold-status.data';
import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ApproveBatchAdjustmentServiceInput } from '@/features/product-expiry/types';
import { blocksSales } from '@/features/product-expiry/utils/lot-under-review';
import { reportClosedMessage } from '@/features/product-expiry/utils/report-closed-message';

import type { BatchAdjustment } from '@prisma/client';

/** Units the lot holds once the approval applies (a renewal: its replacement lot). */
function lotTotalAfterApproval(type: BatchAdjustmentType, lotQuantity: number, newQuantity?: number | null): number {
  if (type === BatchAdjustmentType.PERDIDA_TOTAL || type === BatchAdjustmentType.CARGA_ERRONEA) return 0;
  if (type === BatchAdjustmentType.RENOVADO) return newQuantity ?? lotQuantity;
  if (type === BatchAdjustmentType.CORRECCION_CANTIDAD) return newQuantity ?? lotQuantity;
  return lotQuantity;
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

  // Immutability check — no re-approval, and a rejected report stays rejected
  if (adjustment.status !== 'PENDING') {
    throw new Error(reportClosedMessage(adjustment.status));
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
    const { variantId, branchId } = adjustment.batch;
    // The branch first (the order every stock writer uses), then the lot
    // re-read under it: a branch closed in the meantime may have moved it
    // (BATCH_MOVED_MEANWHILE) or, closed with "discard", left it where it was
    const { branchClosed } = await lockBatchLocationData(tx, adjustment.batchId, { variantId, branchId });
    if (branchClosed) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_ARCHIVED);
    }
    const previousQuantity = variantId ? await lockBatchStockRowData(tx, variantId, branchId) : 0;

    // Re-read under the lock: the report may have been approved meanwhile, and
    // the lot may have sold units since it was loaded
    const fresh = await tx.batchAdjustment.findUniqueOrThrow({
      where: { id: input.adjustmentId },
      select: { status: true, type: true, batch: { select: { quantity: true, holdStatus: true } } },
    });
    if (fresh.status !== 'PENDING') {
      throw new Error(reportClosedMessage(fresh.status));
    }
    // The type as it is now — the report may have been edited since it was loaded
    const type = fresh.type;
    const lotQuantity = fresh.batch.quantity;

    /** The lot went from lotQuantity to `newLotTotal` units: stock follows by that difference. */
    const moveStock = async (newLotTotal: number, reason: BatchStockMovementReason) => {
      if (!variantId) return;
      await applyBatchStockDeltaData(tx, {
        variantId,
        branchId,
        batchId: adjustment.batchId,
        delta: newLotTotal - lotQuantity,
        previousQuantity,
        reason,
        createdByUserId: input.approvedById,
      });
    };

    // Units apartadas can't leave (A7 + A8): what the lot will hold after this
    // approval, and whether it stays on hold, decide how many leave the sellable stock
    if (variantId) {
      // A report that stops sales already took the lot out of sale while pending (bloque 4)
      const wasHeld = fresh.batch.holdStatus !== null || blocksSales(type);
      const newLotTotal = lotTotalAfterApproval(type, lotQuantity, input.newQuantity);
      const stockDelta = newLotTotal - lotQuantity;
      // A renewal closes this lot (held units leave the hold) and opens a fresh one
      const heldDelta =
        type === BatchAdjustmentType.RECLAMO_PROVEEDOR
          ? (wasHeld ? 0 : lotQuantity)
          : wasHeld
            ? (type === BatchAdjustmentType.RENOVADO ? -lotQuantity : stockDelta)
            : 0;
      await assertReservationsCoveredData(tx, { variantId, branchId, stock: previousQuantity, stockDelta, heldDelta, tracksExpiry: true });
    }

    let newBatchId: string | undefined;

    if (type === BatchAdjustmentType.PERDIDA_TOTAL) {
      // Side-effect: zero out batch quantity
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);
      await moveStock(0, BATCH_STOCK_MOVEMENT_REASONS.BATCH_TOTAL_LOSS);

    } else if (type === BatchAdjustmentType.RECLAMO_PROVEEDOR) {
      // Side-effect: mark batch as pending supplier credit (stock unchanged)
      await updateBatchHoldStatusData(
        { batchId: adjustment.batchId, holdStatus: 'PENDING_CREDIT' },
        tx,
      );

    } else if (type === BatchAdjustmentType.RENOVADO) {
      // Side-effect: close original batch and create replacement
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);

      const originalBatch = adjustment.batch;
      const renewedQuantity = input.newQuantity ?? lotQuantity;
      const newBatch = await createBatchData(
        {
          storeId: originalBatch.storeId,
          productId: originalBatch.productId,
          variantId: originalBatch.variantId,
          branchId: originalBatch.branchId,
          batchCode: originalBatch.batchCode
            ? `${originalBatch.batchCode}-R`
            : null,
          quantity: renewedQuantity,
          expiryDate: input.newExpiryDate ?? originalBatch.expiryDate,
          receivedAt: new Date(),
        },
        tx,
      );
      newBatchId = newBatch.id;

      // Old lot closed + replacement created: stock moves by the net difference
      await moveStock(renewedQuantity, BATCH_STOCK_MOVEMENT_REASONS.BATCH_RENEWED);

    } else if (type === BatchAdjustmentType.CARGA_ERRONEA) {
      // Side-effect: zero out batch quantity — same inventory deduction as PERDIDA_TOTAL.
      // No financial record is created: the batch was entered by mistake and never
      // existed economically, so costAmount stays null.
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: 0 }, tx);
      await moveStock(0, BATCH_STOCK_MOVEMENT_REASONS.BATCH_ENTRY_ERROR);

    } else if (type === BatchAdjustmentType.CORRECCION_CANTIDAD) {
      // Side-effect: set batch quantity to the approver-entered corrected value.
      // Unlike every other type, this does NOT zero/close/replace the batch —
      // it edits the existing one in place, which is the whole point of this type.
      if (input.newQuantity == null) {
        throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.CORRECTED_QUANTITY_REQUIRED);
      }
      await updateBatchQuantityData({ batchId: adjustment.batchId, quantity: input.newQuantity }, tx);
      await moveStock(input.newQuantity, BATCH_STOCK_MOVEMENT_REASONS.BATCH_QUANTITY_CORRECTION);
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
  }, STOCK_TRANSACTION_OPTIONS);
}
