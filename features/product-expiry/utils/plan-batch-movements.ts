/**
 * Plan Batch Movements
 *
 * Pure rules for moving units in and out of lots (ProductBatch), shared by
 * every sale and every restock (point 11), so stock and SUM(lots) never drift:
 *
 * - Deduction: good lots (no hold, not expired) nearest expiry first; then
 *   stock without a lot (M9: units the sellable count already took as good);
 *   then expired lots oldest first; held lots (PENDING_CREDIT) never. Never
 *   all-or-nothing — what neither lots nor stock without a lot cover is
 *   reported as `missing`.
 * - Restock: units go back to the lots they were consumed from, nearest expiry
 *   first when a partial return could come from several of them.
 * - Sellable stock: stock − reserved − held − expired. Reservations take good
 *   units first; expired units stay sellable only with confirmation (POS).
 */

import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants';
import type {
  BatchDeductionPlan,
  BatchRestockPlan,
  PlanBatchDeductionInput,
  PlanBatchRestockInput,
  SellableStock,
  SellableStockInput,
} from '@/features/product-expiry/types';


// "Today" is Argentina's calendar day (en-CA formats as YYYY-MM-DD)
const todayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: DEFAULT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const byExpiry = (a: { expiryDate: Date }, b: { expiryDate: Date }) => a.expiryDate.getTime() - b.expiryDate.getTime();

/**
 * A lot expiring today is still good. The expiry is a calendar date stored as
 * UTC midnight; it is compared with today's date in Argentina — not the
 * server's UTC day, which made lots expire at 21:00 the day before.
 */
export function isBatchExpired(expiryDate: Date, today: Date = new Date()): boolean {
  const expiryDay = new Date(expiryDate).toISOString().slice(0, 10);
  return expiryDay < todayFormatter.format(today);
}

export function planBatchDeduction({ batches, quantity, goodCap, untracked = 0, today = new Date() }: PlanBatchDeductionInput): BatchDeductionPlan {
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

  // Stock without a lot counts as good units (computeSellableStock), so it goes
  // before any expired lot (M9) — under the same cap as the good lots
  const fromUntracked = Math.max(0, Math.min(untracked, remaining, goodLeft));
  remaining -= fromUntracked;

  let fromExpired = 0;
  for (const batch of expired) {
    if (remaining <= 0) break;
    const take = Math.min(batch.quantity, remaining);
    allocations.push({ batchId: batch.id, quantity: take, expired: true });
    remaining -= take;
    fromExpired += take;
  }

  return { allocations, fromUntracked, fromExpired, missing: remaining };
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
