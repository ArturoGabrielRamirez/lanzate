/**
 * Deduct Batch Inventory FIFO / Restock Batch Inventory
 *
 * The only code that moves lot (ProductBatch) quantities for a sale, and back
 * for a cancellation or refund (point 11). Lot choice follows
 * planBatchDeduction / planBatchRestock (plan-batch-movements.ts):
 * - sale: good lots nearest expiry first — same expiry: received first (never one on hold or under review), then stock without a lot
 *   (`untracked`, M9), then expired lots oldest first, held lots never; never
 *   all-or-nothing — what isn't covered is returned as `missing` so the caller
 *   can note it on the order;
 * - restock: back to the lots the order item consumed (BatchConsumption),
 *   written as negative BatchConsumption rows.
 *
 * Stock (VariantInventory) moves by the same quantity in the caller, so for
 * products that track expiry stock always equals SUM(lots).
 *
 * Must be called within the sale/restock transaction, after the caller locked
 * the variant_inventory row — that lock serializes concurrent lot movements.
 */

import { updateBatchQuantityData } from '@/features/product-expiry/data/update-batch-quantity.data';
import type {
  DeductBatchInventoryFifoParams,
  DeductBatchInventoryFifoResult,
  RestockBatchInventoryParams,
} from '@/features/product-expiry/types';
import { PENDING_BLOCKING_REPORT_WHERE } from '@/features/product-expiry/utils/lot-under-review';
import { planBatchDeduction, planBatchRestock } from '@/features/product-expiry/utils/plan-batch-movements';

export async function deductBatchInventoryFifo({
  variantId,
  branchId,
  quantityToDeduct,
  orderItemId,
  goodCap,
  untracked,
  tx,
}: DeductBatchInventoryFifoParams): Promise<DeductBatchInventoryFifoResult> {
  const rows = await tx.productBatch.findMany({
    where: { variantId, branchId, quantity: { gt: 0 } },
    select: {
      id: true,
      quantity: true,
      expiryDate: true,
      receivedAt: true,
      createdAt: true,
      holdStatus: true,
      adjustments: { where: PENDING_BLOCKING_REPORT_WHERE, select: { id: true }, take: 1 },
    },
  });
  // A lot under review (bloque 4) is skipped like a lot on hold
  const batches = rows.map(({ adjustments, ...batch }) => ({
    ...batch,
    holdStatus: batch.holdStatus ?? (adjustments.length > 0 ? 'UNDER_REVIEW' : null),
  }));

  const plan = planBatchDeduction({ batches, quantity: quantityToDeduct, goodCap, untracked });

  for (const allocation of plan.allocations) {
    const batch = batches.find((b) => b.id === allocation.batchId)!;
    await updateBatchQuantityData({ batchId: batch.id, quantity: batch.quantity - allocation.quantity }, tx);

    if (orderItemId) {
      await tx.batchConsumption.create({
        data: {
          batchId: batch.id,
          orderItemId,
          variantId,
          branchId,
          quantityDelta: allocation.quantity,
        },
      });
    }
  }

  return { fromUntracked: plan.fromUntracked, fromExpired: plan.fromExpired, missing: plan.missing };
}

/**
 * Puts `quantity` units of an order item back into the lots it consumed.
 * Returns the units that had no lot to go back to (sold before lots were
 * recorded per item) — the caller still restocks them as plain stock.
 */
export async function restockBatchInventory({ orderItemId, quantity, branchId, tx }: RestockBatchInventoryParams): Promise<number> {
  const rows = await tx.batchConsumption.findMany({
    // A lot that is at another branch now (its branch was archived, M12) isn't refilled here
    where: { orderItemId, ...(branchId ? { batch: { branchId } } : {}) },
    select: {
      batchId: true,
      variantId: true,
      branchId: true,
      quantityDelta: true,
      batch: { select: { quantity: true, expiryDate: true, receivedAt: true, createdAt: true } },
    },
  });

  const netByBatch = new Map<
    string,
    { quantity: number; expiryDate: Date; receivedAt: Date; createdAt: Date; current: number; variantId: string; branchId: string }
  >();
  for (const row of rows) {
    const entry = netByBatch.get(row.batchId) ?? {
      quantity: 0,
      expiryDate: row.batch.expiryDate,
      receivedAt: row.batch.receivedAt,
      createdAt: row.batch.createdAt,
      current: row.batch.quantity,
      variantId: row.variantId,
      branchId: row.branchId,
    };
    entry.quantity += row.quantityDelta;
    netByBatch.set(row.batchId, entry);
  }

  const plan = planBatchRestock({
    consumed: Array.from(netByBatch, ([batchId, entry]) => ({
      batchId,
      quantity: entry.quantity,
      expiryDate: entry.expiryDate,
      receivedAt: entry.receivedAt,
      createdAt: entry.createdAt,
    })),
    quantity,
  });

  for (const allocation of plan.allocations) {
    const lot = netByBatch.get(allocation.batchId)!;
    await updateBatchQuantityData({ batchId: allocation.batchId, quantity: lot.current + allocation.quantity }, tx);
    await tx.batchConsumption.create({
      data: {
        batchId: allocation.batchId,
        orderItemId,
        variantId: lot.variantId,
        branchId: lot.branchId,
        quantityDelta: -allocation.quantity,
      },
    });
  }

  return plan.unassigned;
}
