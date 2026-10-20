/**
 * Deduct Batch Inventory FIFO
 *
 * Automatically deducts stock from the batch(es) with the nearest expiry date first
 * (First-In, First-Out based on expiryDate ASC).
 *
 * Rules:
 * - Only active batches (quantity > 0, holdStatus IS NULL) are eligible.
 * - Batches are processed in ascending expiryDate order.
 * - If a batch is exhausted, deduction continues to the next batch.
 * - Also writes a BatchConsumption audit row per batch touched, when orderItemId is provided.
 * - Throws InsufficientBatchStockError when total available < quantityToDeduct.
 *
 * Must be called within an existing Prisma transaction to prevent race conditions
 * on concurrent POS sales for the same variant/branch.
 */

import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import type { DeductBatchInventoryFifoParams } from '@/features/product-expiry/types';

/**
 * Thrown when the total active batch quantity is insufficient to fulfill
 * the requested deduction. The POS sale is NOT blocked — this is logged
 * as a warning to allow batch state to drift from general inventory.
 * Kept as class (not factory function) because POS service uses instanceof check.
 */
export class InsufficientBatchStockError extends Error {
  constructor(
    public readonly requested: number,
    public readonly available: number,
  ) {
    super(
      `Insufficient batch stock: requested ${requested}, available ${available}`,
    );
    this.name = 'InsufficientBatchStockError';
  }
}

export async function deductBatchInventoryFifo({
  variantId,
  branchId,
  quantityToDeduct,
  orderItemId,
  tx,
}: DeductBatchInventoryFifoParams): Promise<void> {
  // Fetch active batches sorted by expiryDate ASC (FIFO)
  const activeBatches = await tx.productBatch.findMany({
    where: {
      variantId,
      branchId,
      quantity: { gt: 0 },
      holdStatus: null,
    },
    orderBy: { expiryDate: 'asc' },
    select: { id: true, quantity: true },
  });

  const totalAvailable = activeBatches.reduce((sum, b) => sum + b.quantity, 0);

  if (totalAvailable < quantityToDeduct) {
    throw new InsufficientBatchStockError(quantityToDeduct, totalAvailable);
  }

  let remaining = quantityToDeduct;

  for (const batch of activeBatches) {
    if (remaining <= 0) break;

    const deducted = Math.min(batch.quantity, remaining);
    const newQuantity = batch.quantity - deducted;

    await updateBatchQuantityData({ batchId: batch.id, quantity: newQuantity }, tx);

    if (orderItemId) {
      await tx.batchConsumption.create({
        data: {
          batchId: batch.id,
          orderItemId,
          variantId,
          branchId,
          quantityDelta: deducted,
        },
      });
    }

    remaining -= deducted;
  }
}
