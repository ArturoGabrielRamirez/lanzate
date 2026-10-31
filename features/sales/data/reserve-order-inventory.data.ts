import { createInventoryReservation } from '@/features/sales/data/create-inventory-reservation.data'
import type { ReserveOrderInventoryDataInput } from '@/features/sales/types/order-creation.types'
import { isVariantInventoryTracked } from '@/features/storefront/orders/data/get-available-quantity.data'

/**
 * Reserve Order Inventory Data
 *
 * Creates InventoryReservation records for all items that have a variantId and
 * belong to a product with inventory tracking enabled.
 *
 * The single reservation path of both channels (point 12): POS seña/layaway and
 * every storefront order hold stock this way without deducting it. Quantities
 * are summed per variant (one reservation per order + branch + variant), or
 * given by the caller (`quantityByVariant`, an offline seña short of stock, M6).
 * Reservations are consumed or released when the order is paid or cancelled.
 *
 * Must be called inside a prisma.$transaction — uses the provided tx.
 */
export async function reserveOrderInventoryData(
  input: ReserveOrderInventoryDataInput
): Promise<void> {
  const { tx, orderId, orderItems, items, branchId, expiresAt = null, quantityByVariant } = input

  // Build map: productId+variantId → orderItemId (for linking reservation to item)
  const orderItemIdMap = new Map(
    orderItems
      .filter((oi) => oi.variantId !== null)
      .map((oi) => [oi.variantId!, oi.id])
  )

  const quantitiesByVariant = quantityByVariant ?? new Map<string, number>()
  if (!quantityByVariant) {
    for (const item of items) {
      quantitiesByVariant.set(item.variantId, (quantitiesByVariant.get(item.variantId) ?? 0) + item.quantity)
    }
  }

  for (const [variantId, quantity] of quantitiesByVariant) {
    if (quantity <= 0) continue
    if (!(await isVariantInventoryTracked(variantId, tx))) continue

    await createInventoryReservation(tx, {
      orderId,
      orderItemId: orderItemIdMap.get(variantId) ?? null,
      branchId,
      variantId,
      quantity,
      expiresAt,
    })
  }
}
