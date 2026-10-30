import type { PrismaTransactionClient } from '@/features/global/types';
import type { BatchStockMovementReason } from '@/features/product-expiry/constants/batch-stock';
import { applyVariantInventoryDeltasData } from '@/features/sales/data/apply-variant-inventory-deltas.data';

/**
 * Apply Batch Stock Delta Data
 *
 * How a lot change moves stock (sales-full-audit-2026-10-28.md, A10): by the
 * difference in the lot, never by setting stock to SUM(lots). A gap between
 * stock and lots that was already there (stock without a lot, units sold when
 * lots were short) is kept as it was instead of being silently erased or
 * invented the next time a lot changes.
 *
 * Stock never goes below 0: when lots held more than stock (a sale took units
 * the lots couldn't cover), taking a lot down only takes what stock has.
 *
 * Writes a MANUAL_ADJUSTMENT movement with { reason, batchId, previousQuantity,
 * newQuantity } so the change shows up in the stock history. A zero delta
 * writes nothing.
 *
 * The caller must have locked the row first (lockBatchStockRowData) and pass
 * the quantity it read there as `previousQuantity`.
 */
export async function applyBatchStockDeltaData(
  tx: PrismaTransactionClient,
  input: {
    variantId: string;
    branchId: string;
    /** The lot that changed; null for a change of all the lots at once (reconcile). */
    batchId: string | null;
    delta: number;
    previousQuantity: number;
    reason: BatchStockMovementReason;
    createdByUserId?: string | null;
  },
): Promise<void> {
  const { variantId, branchId, batchId, previousQuantity, reason, createdByUserId } = input;
  const delta = Math.max(input.delta, -previousQuantity);
  if (delta === 0) return;

  await applyVariantInventoryDeltasData(tx, [{ variantId, branchId, delta }]);
  await tx.inventoryMovement.create({
    data: {
      variantId,
      branchId,
      type: 'MANUAL_ADJUSTMENT',
      quantityDelta: delta,
      createdByUserId: createdByUserId ?? null,
      metadata: { reason, batchId, previousQuantity, newQuantity: previousQuantity + delta },
    },
  });
}
