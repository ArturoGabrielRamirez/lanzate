import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Get Stranded Open Orders At Store Data Function
 *
 * Finds Order rows still `QUOTE`/`OPEN` for a store, plus the `ACTIVE`
 * InventoryReservation rows tied to them — the residue that the force-close
 * path's deliberate skip of `hasOpenOrdersAtStoreData` can leave behind
 * (docs/inventory-store-close.md hallazgo 2): an order that was already
 * open before the owner requested account deletion, never resolved during
 * the 30-day grace period, and is still open when the cron finally closes
 * the store. The order's `InventoryReservation`s survive untouched — nobody
 * releases or consumes them — pointing at a `VariantInventory` that also
 * never gets touched by the close.
 *
 * Only meaningful on the forced path. The manual close (deleteStoreService)
 * already blocks via `hasOpenOrdersAtStoreData` earlier in the same
 * transaction, so by the time anything else runs there are provably zero
 * open orders left to find — calling this from that path would always
 * return empty arrays.
 *
 * Read-only — captured right before closing, purely so the activity log can
 * surface it. Nothing here resolves the order or releases the reservation:
 * doing that would require opening a mutation path for a store that's about
 * to become permanently unreachable, which is out of scope (same reasoning
 * as hallazgo 1 for PENDING_CREDIT batches/adjustments).
 */
export interface StrandedOpenOrders {
  openOrderIds: string[];
  activeReservationIds: string[];
  // Index signature so this is structurally assignable to the activity
  // log's `metadata?: Record<string, unknown>` field.
  [key: string]: string[];
}

export async function getStrandedOpenOrdersAtStoreData(
  storeId: string,
  tx?: Prisma.TransactionClient
): Promise<StrandedOpenOrders> {
  const client = tx ?? prisma;

  const openOrders = await client.order.findMany({
    where: { storeId, lifecycleStatus: { in: ['QUOTE', 'OPEN'] } },
    select: { id: true },
  });

  const openOrderIds = openOrders.map((order) => order.id);

  if (openOrderIds.length === 0) {
    return { openOrderIds: [], activeReservationIds: [] };
  }

  const activeReservations = await client.inventoryReservation.findMany({
    where: { orderId: { in: openOrderIds }, status: 'ACTIVE' },
    select: { id: true },
  });

  return {
    openOrderIds,
    activeReservationIds: activeReservations.map((reservation) => reservation.id),
  };
}
