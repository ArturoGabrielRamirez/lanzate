import { Prisma, type OrderItem } from '@prisma/client'

import { FULFILLMENT_DEFAULT_GROUP } from '@/features/sales/constants/fulfillment'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { CreateOrderItemsDataInput } from '@/features/sales/types/order-creation.types'

const { Decimal } = Prisma

/**
 * Create Order Items Data
 *
 * Creates all OrderItem records with immutable product/variant snapshots.
 *
 * Prices come already resolved by the server (see pos-order-transaction):
 * - unitPrice = list price, price = final price after campaigns,
 * - lineDiscount = (unitPrice − price) × quantity, lineSubtotal = lineTotal = price × quantity,
 * - lineTax = 0 — tax is order-level.
 *
 * Products are looked up scoped to `storeId`; a product of another store is rejected.
 *
 * Fulfillment assignment:
 * - Items with fulfillmentGroup → assigned to that group's fulfillment
 * - Items without fulfillmentGroup → assigned to the default fulfillment
 *
 * Returns the created rows in input order, for callers that need to correlate
 * `lines[i]` with the created OrderItem.id.
 */
export async function createOrderItemsData(input: CreateOrderItemsDataInput): Promise<OrderItem[]> {
  const { tx, orderId, storeId, lines, fulfillmentMap } = input

  // Fetch product + variant snapshots in one query
  const productIds = [...new Set(lines.map((l) => l.item.productId))]
  const products = await tx.product.findMany({
    where: { id: { in: productIds }, storeId },
    include: { variants: { select: { id: true, sku: true } } },
  })

  const productSnapshotMap = new Map(
    products.map((p) => [p.id, { name: p.name, isDigital: p.isDigital }])
  )
  const variantSkuMap = new Map(
    products.flatMap((p) => p.variants.map((v) => [v.id, v.sku]))
  )

  const orderItemsData = lines.map(({ item, listPrice, effectivePrice }) => {
    const snapshot = productSnapshotMap.get(item.productId)
    if (!snapshot) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    const unitPrice = new Decimal(listPrice)
    const price = new Decimal(effectivePrice)
    const lineSubtotal = price.mul(item.quantity)

    // Resolve fulfillment
    const groupKey = item.fulfillmentGroup ?? FULFILLMENT_DEFAULT_GROUP
    const fulfillmentId = fulfillmentMap.get(groupKey) ?? fulfillmentMap.get(FULFILLMENT_DEFAULT_GROUP)
    if (!fulfillmentId) throw new Error(`Fulfillment not found for group: ${groupKey}`)

    return {
      orderId,
      fulfillmentId,
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      currency: 'ARS',
      unitPrice,
      price,
      lineSubtotal,
      lineDiscount: unitPrice.sub(price).mul(item.quantity),
      lineTax: new Decimal(0),
      lineTotal: lineSubtotal,
      productNameSnapshot: snapshot.name,
      variantSkuSnapshot: item.variantId ? (variantSkuMap.get(item.variantId) ?? null) : null,
      isDigitalSnapshot: snapshot.isDigital,
    }
  })

  // One INSERT for every line (audit A3: one create per line was a round trip
  // each inside the sale's transaction). Postgres returns the rows in VALUES
  // order; they're still matched back to `lines` by product, variant and
  // quantity so the input-order contract above never depends on that.
  const created = await tx.orderItem.createManyAndReturn({ data: orderItemsData })
  const pending = [...created]
  return orderItemsData.map((data) => {
    const index = pending.findIndex(
      (row) => row.productId === data.productId && row.variantId === data.variantId && row.quantity === data.quantity,
    )
    return pending.splice(index, 1)[0]
  })
}
