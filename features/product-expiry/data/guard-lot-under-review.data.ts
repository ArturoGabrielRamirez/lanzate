import type { PrismaTransactionClient } from '@/features/global/types';
import { assertReservationsCoveredData } from '@/features/product-expiry/data/assert-reservations-covered.data';
import { lockBatchStockRowData } from '@/features/product-expiry/data/lock-batch-stock-row.data';

/**
 * Guard Lot Under Review Data (bloque 4, M13)
 *
 * A report that stops sales takes the lot out of what can be sold, so it is a
 * stock operation like any other: units apartadas can't be in it (A8). Locks
 * the lot's stock row — which also serializes reports, edits, approvals and
 * rejections of the same lot — and, when `startsBlocking` (the report is about
 * to stop sales on a lot that is still sellable), checks the rest still covers
 * live reservations.
 *
 * Must run inside the report's transaction, before the report is written.
 * Calling it again in the same transaction just re-takes the same lock.
 */
export async function guardLotUnderReviewData(
  tx: PrismaTransactionClient,
  batch: { variantId: string | null; branchId: string; quantity: number; holdStatus: string | null },
  startsBlocking: boolean,
): Promise<void> {
  if (!batch.variantId) return;
  const stock = await lockBatchStockRowData(tx, batch.variantId, batch.branchId);
  if (!startsBlocking || batch.holdStatus !== null) return;

  await assertReservationsCoveredData(tx, {
    variantId: batch.variantId,
    branchId: batch.branchId,
    stock,
    stockDelta: 0,
    heldDelta: batch.quantity,
    tracksExpiry: true,
  });
}
