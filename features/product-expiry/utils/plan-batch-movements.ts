/**
 * Plan Batch Movements
 *
 * Pure rules for moving units in and out of lots (ProductBatch), shared by
 * every sale and every restock (point 11), so stock and SUM(lots) never drift:
 *
 * - Deduction: good lots (no hold, not expired) nearest expiry first; then
 *   expired lots oldest first; held lots (PENDING_CREDIT) never. Never
 *   all-or-nothing — what lots can't cover is reported as `missing`.
 * - Restock: units go back to the lots they were consumed from, nearest expiry
 *   first when a partial return could come from several of them.
 * - Sellable stock: stock − reserved − held − expired. Reservations take good
 *   units first; expired units stay sellable only with confirmation (POS).
 */

import type {
  BatchDeductionPlan,
  BatchRestockPlan,
  PlanBatchDeductionInput,
  PlanBatchRestockInput,
  SellableStock,
  SellableStockInput,
} from '@/features/product-expiry/types';

const startOfDay = (date: Date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const byExpiry = (a: { expiryDate: Date }, b: { expiryDate: Date }) => a.expiryDate.getTime() - b.expiryDate.getTime();

/** Same day rule as deriveExpiryStatus: a lot expiring today is still good. */
export function isBatchExpired(expiryDate: Date, today: Date = new Date()): boolean {
  return startOfDay(expiryDate) < startOfDay(today);
}

export function planBatchDeduction({ batches, quantity, goodCap, today = new Date() }: PlanBatchDeductionInput): BatchDeductionPlan {
  const usable = batches.filter((b) => b.quantity > 0 && b.holdStatus === null);
  const good = usable.filter((b) => !isBatchExpired(b.expiryDate, today)).sort(byExpiry);
  const expired = usable.filter((b) => isBatchExpired(b.expiryDate, today)).sort(byExpiry);

  const allocations: BatchDeductionPlan['allocations'] = [];
  let remaining = quantity;
  // goodCap: good units this sale may take (the rest cover other orders' reservations)
  let goodLeft = goodCap === undefined ? Infinity : Math.max(0, goodCap);

  for (const batch of good) {
    const take = Math.min(batch.quantity, remaining, goodLeft);
    if (take <= 0) break;
    allocations.push({ batchId: batch.id, quantity: take, expired: false });
    remaining -= take;
    goodLeft -= take;
  }

  let fromExpired = 0;
  for (const batch of expired) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity, remaining);
    allocations.push({ batchId: batch.id, quantity: take, expired: true });
    remaining -= take;
    fromExpired += take;
  }

  return { allocations, fromExpired, missing: remaining };
}

export function planBatchRestock({ consumed, quantity }: PlanBatchRestockInput): BatchRestockPlan {
  const lots = consumed.filter((c) => c.quantity > 0).sort(byExpiry);

  const allocations: BatchRestockPlan['allocations'] = [];
  let remaining = quantity;

  for (const lot of lots) {
    if (remaining <= 0) break;
    const give = Math.min(lot.quantity, remaining);
    allocations.push({ batchId: lot.batchId, quantity: give });
    remaining -= give;
  }

  return { allocations, unassigned: remaining };
}

export function computeSellableStock({ stock, reserved, held, expired }: SellableStockInput): SellableStock {
  const notHeld = stock - held;
  const available = Math.max(0, notHeld - expired - reserved);
  const sellableExpired = Math.min(expired, Math.max(0, notHeld - reserved - available));
  return { available, expired: sellableExpired };
}
