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
 * Extra snapshots (bajo "la línea no guarda costo/variante/promo/impuesto",
 * sales-bajo-order-item-snapshots.md), none of them backfilled for historical rows:
 * - costSnapshot: ProductVariant.cost at sale time, per unit (like unitPrice/price). When
 *   that was null or 0 (no real cost ever loaded), falls back to unitPrice (the list price,
 *   never the post-promo price) just so there's a number to look at —
 *   costSnapshotIsEstimate marks that case explicitly.
 * - variantNameSnapshot: the variant's attribute-value combination (e.g. "Talla M / Color
 *   Rojo"), not the product name (already in productNameSnapshot). Null for a simple
 *   product's sole variant.
 * - saleEventIdsSnapshot: the combinable sale-event ids (D1) already resolved and
 *   validated server-side for that line — loose ids, no FK.
 * - taxRateSnapshot: Store.taxRate (%) in effect at sale time. Record-only — does not
 *   change how tax is computed (lineTax stays 0, order-level).
 *
 * Fulfillment assignment:
 * - Items with fulfillmentGroup → assigned to that group's fulfillment
 * - Items without fulfillmentGroup → assigned to the default fulfillment
 *
 * Returns the created rows in input order, for callers that need to correlate
 * `lines[i]` with the created OrderItem.id.
 */
export async function createOrderItemsData(input: CreateOrderItemsDataInput): Promise<OrderItem[]> {
  const { tx, orderId, storeId, lines, fulfillmentMap, taxRate } = input

  // Fetch product + variant snapshots in one query
  const productIds = [...new Set(lines.map((l) => l.item.productId))]
  const products = await tx.product.findMany({
    where: { id: { in: productIds }, storeId },
    include: {
      variants: {
        select: {
          id: true,
          sku: true,
          cost: true,
          attributeValues: { select: { attributeValue: { select: { value: true } } } },
        },
      },
    },
  })

  const productSnapshotMap = new Map(
    products.map((p) => [p.id, { name: p.name, isDigital: p.isDigital }])
  )
  const variantSkuMap = new Map(
    products.flatMap((p) => p.variants.map((v) => [v.id, v.sku]))
  )
  const variantCostMap = new Map(
    products.flatMap((p) => p.variants.map((v) => [v.id, v.cost]))
  )
  const variantNameMap = new Map(
    products.flatMap((p) =>
      p.variants.map((v) => [
        v.id,
        v.attributeValues.length > 0 ? v.attributeValues.map((av) => av.attributeValue.value).join(' / ') : null,
      ])
    )
  )

  const taxRateSnapshot = new Decimal(taxRate)

  const orderItemsData = lines.map(({ item, listPrice, effectivePrice, saleEventIds }) => {
    const snapshot = productSnapshotMap.get(item.productId)
    if (!snapshot) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    const unitPrice = new Decimal(listPrice)
    const price = new Decimal(effectivePrice)
    const lineSubtotal = price.mul(item.quantity)

    // Resolve fulfillment
    const groupKey = item.fulfillmentGroup ?? FULFILLMENT_DEFAULT_GROUP
    const fulfillmentId = fulfillmentMap.get(groupKey) ?? fulfillmentMap.get(FULFILLMENT_DEFAULT_GROUP)
    if (!fulfillmentId) throw new Error(`Fulfillment not found for group: ${groupKey}`)

    const variantCost = item.variantId ? variantCostMap.get(item.variantId) : null
    const hasRealCost = variantCost != null && !variantCost.isZero()
    const costSnapshot = hasRealCost ? variantCost : unitPrice
    const costSnapshotIsEstimate = !hasRealCost
    const variantNameSnapshot = item.variantId ? (variantNameMap.get(item.variantId) ?? null) : null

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
      variantNameSnapshot,
      isDigitalSnapshot: snapshot.isDigital,
      costSnapshot,
      costSnapshotIsEstimate,
      saleEventIdsSnapshot: saleEventIds,
      taxRateSnapshot,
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
