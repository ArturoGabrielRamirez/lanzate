import type { PrismaTransactionClient } from '@/features/global/types';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getUnsellableBatchQuantitiesData } from '@/features/product-expiry/data/get-unsellable-batch-quantities.data';
import { BatchStockError } from '@/features/product-expiry/utils/batch-stock-error';
import { liveReservationWhere } from '@/features/sales/utils/active-reservation';

/**
 * Assert Reservations Covered Data (sales-full-audit-2026-10-28.md, A7 + A8)
 *
 * Units apartadas — an unpaid online order or a POS seña, while its
 * reservation is live — can't be taken out by a stock operation. After the
 * operation, what is left that can be handed over (stock − units in lots on
 * hold) must still cover them. Otherwise it throws RESERVED_UNITS_IN_USE with
 * how many are apartadas, by which orders, and how many can still be taken.
 *
 * `stockDelta` is the change in stock (negative when units leave); `heldDelta`
 * the change in units on hold (positive when a lot goes into a supplier claim,
 * A7). Taking units that were already on hold changes neither side of the
 * check, so it always passes.
 *
 * Call it with the variant × branch stock row already locked
 * (lockBatchStockRowData / the transfer's row lock), passing the stock read
 * under that lock, so a sale at the same time can't slip past it.
 */
export async function assertReservationsCoveredData(
  tx: PrismaTransactionClient,
  input: { variantId: string; branchId: string; stock: number; stockDelta: number; heldDelta?: number; tracksExpiry: boolean },
): Promise<void> {
  const { variantId, branchId, stock, stockDelta, heldDelta = 0, tracksExpiry } = input;
  const leaving = heldDelta - stockDelta;
  if (leaving <= 0) return;

  const reservations = await tx.inventoryReservation.findMany({
    where: { variantId, branchId, ...liveReservationWhere() },
    select: { quantity: true, order: { select: { saleNumber: true } } },
  });
  const reserved = reservations.reduce((sum, r) => sum + r.quantity, 0);
  if (reserved === 0) return;

  const held = tracksExpiry ? (await getUnsellableBatchQuantitiesData([variantId], branchId, tx)).get(variantId)?.held ?? 0 : 0;
  const free = Math.max(0, stock - held - reserved);
  if (leaving <= free) return;

  const orders = [...new Set(reservations.map((r) => r.order.saleNumber))]
    .sort((a, b) => a - b)
    .map((n) => `#${n}`)
    .join(', ');
  throw new BatchStockError(PRODUCT_EXPIRY_ERROR_MESSAGES.RESERVED_UNITS_IN_USE, { reserved, orders, max: free });
}
