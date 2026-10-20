import { Prisma, type OrderItem } from '@prisma/client'

import { FULFILLMENT_DEFAULT_GROUP } from '@/features/sales/constants/fulfillment'
import type { CreateOrderItemsDataInput } from '@/features/sales/types/order-creation.types'

const { Decimal } = Prisma

/**
 * Create Order Items Data
 *
 * Creates all OrderItem records with immutable product/variant snapshots.
 *
 * Price resolution:
 * - Items with variantId → price fetched from DB via pricesMap (never trusts client price)
 * - Items with variantId=null → customUnitPrice from item (cashier-set precio libre)
 *
 * Discount resolution:
 * - When an item has `eventPrice` < DB price, the event price is used as the effective
 *   unit price and `lineDiscount` is computed as (dbPrice - eventPrice) * quantity.
 *   This records the sale event discount for analytics and reporting.
 *
 * Fulfillment assignment:
 * - Items with fulfillmentGroup → assigned to that group's fulfillment
 * - Items without fulfillmentGroup → assigned to the default fulfillment
 *
 * @throws Error if a variant's price is not found in pricesMap
 * @throws Error if a required fulfillment is missing from fulfillmentMap
 *
 * Returns the created rows in input order, for callers that need to correlate
 * `items[i]` with the created OrderItem.id.
 */
export async function createOrderItemsData(input: CreateOrderItemsDataInput): Promise<OrderItem[]> {
  const { tx, orderId, items, pricesMap, fulfillmentMap } = input

  // Fetch product + variant snapshots in one query
  const productIds = [...new Set(items.map((i) => i.productId))]
  const products = await tx.product.findMany({
    where: { id: { in: productIds } },
    include: { variants: { select: { id: true, sku: true } } },
  })

  const productSnapshotMap = new Map(
    products.map((p) => [p.id, { name: p.name, isDigital: p.isDigital }])
  )
  const variantSkuMap = new Map(
    products.flatMap((p) => p.variants.map((v) => [v.id, v.sku]))
  )

  const orderItemsData = items.map((item) => {
    // Resolve base unit price from DB
    let unitPrice: Prisma.Decimal
    if (item.variantId) {
      const dbPrice = pricesMap.get(item.variantId)
      if (!dbPrice) throw new Error(`Price not found for variant ${item.variantId}`)
      unitPrice = dbPrice
    } else {
      if (item.customUnitPrice == null) {
        throw new Error(
          `customUnitPrice is required for item without variantId (productId: ${item.productId})`
        )
      }
      unitPrice = new Decimal(item.customUnitPrice)
    }

    // Resolve effective unit price — apply event price when it is lower than DB price
    const effectiveUnitPrice =
      item.eventPrice !== undefined && item.eventPrice < unitPrice.toNumber()
        ? new Decimal(item.eventPrice)
        : unitPrice

    // lineDiscount captures the per-item discount from sale events
    const lineDiscount = unitPrice.sub(effectiveUnitPrice).mul(item.quantity)
    const lineSubtotal = effectiveUnitPrice.mul(item.quantity)

    const snapshot = productSnapshotMap.get(item.productId)
    if (!snapshot) throw new Error(`Product snapshot not found: ${item.productId}`)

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
      price: effectiveUnitPrice,
      lineSubtotal,
      lineDiscount,
      lineTax: new Decimal(0),
      lineTotal: lineSubtotal,
      productNameSnapshot: snapshot.name,
      variantSkuSnapshot: item.variantId ? (variantSkuMap.get(item.variantId) ?? null) : null,
      isDigitalSnapshot: snapshot.isDigital,
    }
  })

  return Promise.all(orderItemsData.map((data) => tx.orderItem.create({ data })))
}
