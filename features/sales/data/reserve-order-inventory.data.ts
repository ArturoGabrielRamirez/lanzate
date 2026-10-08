import { createInventoryReservation } from '@/features/sales/data/create-inventory-reservation.data'
import type { ReserveOrderInventoryDataInput } from '@/features/sales/types/order-creation.types'

/**
 * Reserve Order Inventory Data
 *
 * Creates InventoryReservation records for all items that have a variantId and
 * belong to a product with inventory tracking enabled.
 *
 * Used for RESERVED checkout mode (seña/layaway) to hold stock without deducting it.
 * Reservations are consumed or released when the order is paid or cancelled.
 *
 * Must be called inside a prisma.$transaction — uses the provided tx.
 */
export async function reserveOrderInventoryData(
  input: ReserveOrderInventoryDataInput
): Promise<void> {
  const { tx, orderId, orderItems, items, branchId } = input

  // Build map: productId+variantId → orderItemId (for linking reservation to item)
  const orderItemIdMap = new Map(
    orderItems
      .filter((oi) => oi.variantId !== null)
      .map((oi) => [oi.variantId!, oi.id])
  )

  for (const item of items) {
    if (!item.variantId) continue

    const variant = await tx.productVariant.findUnique({
      where: { id: item.variantId },
      select: { product: { select: { trackInventory: true } } },
    })

    if (!variant?.product.trackInventory) continue

    const orderItemId = orderItemIdMap.get(item.variantId) ?? null

    await createInventoryReservation(tx, {
      orderId,
      orderItemId,
      branchId,
      variantId: item.variantId,
      quantity: item.quantity,
    })
  }
}
