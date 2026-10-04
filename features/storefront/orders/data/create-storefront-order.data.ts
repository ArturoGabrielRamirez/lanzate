import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { createInventoryReservation } from '@/features/sales/data/create-inventory-reservation.data'
import { getLastSaleNumberData } from '@/features/sales/data/get-last-sale-number.data'
import { getVariantPricesData } from '@/features/sales/data/get-variant-prices.data'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { computeAvailableQuantity } from '@/features/storefront/orders/data/get-available-quantity.data'
import type {
  ComputeShippingTotalInput,
  CreateStorefrontOrderDataInput,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

import type { PrismaClient } from '@prisma/client'

const { Decimal, sql } = Prisma

/**
 * Compute Shipping Total
 *
 * Pure function that determines the shipping charge for a storefront order.
 * Precedence: branch deliveryFlatRate → store shippingFlatRate → 0 (no charge).
 * Free-threshold precedence: branch deliveryFreeAbove → store shippingFreeAbove → null.
 *
 * Returns 0 for PICKUP, DIGITAL, or when effective rate is zero.
 * Returns 0 when the subtotal meets or exceeds the effective free-shipping threshold.
 */
export function computeShippingTotal(params: ComputeShippingTotalInput): number {
  const {
    fulfillmentType,
    subtotal,
    branchDeliveryFlatRate,
    branchDeliveryFreeAbove,
    storeShippingFlatRate,
    storeShippingFreeAbove,
  } = params

  // Only DELIVERY orders can incur a shipping charge
  if (fulfillmentType !== 'DELIVERY') return 0

  const effectiveRate = branchDeliveryFlatRate ?? storeShippingFlatRate ?? 0
  if (effectiveRate <= 0) return 0

  const effectiveThreshold = branchDeliveryFreeAbove ?? storeShippingFreeAbove ?? null

  // Threshold reached → free shipping
  if (effectiveThreshold !== null && subtotal >= effectiveThreshold) return 0

  return effectiveRate
}

async function lockVariantInventoryRow(
  variantId: string,
  branchId: string,
  tx: PrismaTransactionClient | PrismaClient
) {
  await tx.$executeRaw(
    sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`
  )
}

/**
 * Validates reservable stock for a single variant.
 * Uses computeAvailableQuantity (from the shared helper) to calculate
 * available units within the current transaction context.
 */
async function validateReservableStock(
  variantId: string,
  branchId: string,
  requestedQuantity: number,
  tx: PrismaTransactionClient | PrismaClient
) {
  // Lock first so that the read is consistent across concurrent orders
  await lockVariantInventoryRow(variantId, branchId, tx)

  const available = await computeAvailableQuantity(variantId, branchId, tx)

  // computeAvailableQuantity returns 0 when the variant is not found
  if (available === 0 && requestedQuantity > 0) {
    const variantCheck = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true },
    })
    if (!variantCheck) {
      throw new Error(`Variant not found: ${variantId}`)
    }
  }

  if (available < requestedQuantity) {
    throw new Error(
      `Insufficient stock for variant ${variantId} at branch ${branchId}. Available: ${available}, Requested: ${requestedQuantity}`
    )
  }
}

/**
 * Create Storefront Order Data
 *
 * Creates an UNPAID STOREFRONT order and reserves stock for tracked variants.
 * Does NOT deduct VariantInventory until payment capture.
 * Accepts null userId for guest (unauthenticated) orders.
 *
 * Shipping is computed from branch-level delivery settings (fetched within the
 * transaction) with store-level settings as fallback (passed via params).
 * Precedence: branch.deliveryFlatRate → storeShippingFlatRate → 0 (no charge).
 */
export async function createStorefrontOrderData(
  params: CreateStorefrontOrderDataInput
): Promise<CreateStorefrontOrderResult> {
  const { userId, input, storeShippingFlatRate, storeShippingFreeAbove } = params
  const {
    storeId,
    branchId,
    items,
    fulfillment,
    customerName,
    customerEmail,
    customerPhone,
    clientReferenceId,
  } = input

  const saleNumber = await getLastSaleNumberData(storeId)

  const result = await prisma.$transaction(async (tx) => {
    // Prevent indefinite waits if a concurrent transaction holds a lock
    await tx.$executeRaw(Prisma.sql`SET LOCAL lock_timeout = '5s'`)

    const variantIds = items.map((i) => i.variantId)

    const pricesMap = await getVariantPricesData(variantIds, tx)

    // Sort by variantId before acquiring row locks to prevent deadlocks when
    // concurrent orders share overlapping variants locked in different orders.
    const sortedItems = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId))
    for (const item of sortedItems) {
      await validateReservableStock(item.variantId, branchId, item.quantity, tx)
    }

    const subtotal = items.reduce((sum, item) => {
      const price = pricesMap.get(item.variantId)
      if (!price) throw new Error(`Price not found for variant ${item.variantId}`)
      return sum.add(price.mul(item.quantity))
    }, new Decimal(0))

    // Fetch branch delivery settings within the transaction to resolve the effective rate.
    // Also doubles as the "is this branch still active" check — an archived branch must
    // never receive new orders, only the ones it already had before archiving.
    const branchDelivery = await tx.branch.findUnique({
      where: { id: branchId, storeId, deletedAt: null },
      select: { deliveryFlatRate: true, deliveryFreeAbove: true },
    })

    if (!branchDelivery) {
      throw new Error(GUEST_ORDER_ERROR_MESSAGES.BRANCH_NOT_FOUND)
    }

    const shippingTotalNumber = computeShippingTotal({
      fulfillmentType: fulfillment.type,
      subtotal: subtotal.toNumber(),
      branchDeliveryFlatRate: branchDelivery?.deliveryFlatRate
        ? branchDelivery.deliveryFlatRate.toNumber()
        : null,
      branchDeliveryFreeAbove: branchDelivery?.deliveryFreeAbove
        ? branchDelivery.deliveryFreeAbove.toNumber()
        : null,
      storeShippingFlatRate,
      storeShippingFreeAbove,
    })

    const shippingTotal = new Decimal(shippingTotalNumber)
    const total = subtotal.add(shippingTotal)

    const createdOrder = await tx.order.create({
      data: {
        userId,
        storeId,
        branchId,

        channel: 'STOREFRONT',
        saleNumber,
        clientReferenceId: clientReferenceId ?? null,

        createdByUserId: null,
        customerUserId: userId,
        customerName,
        customerEmail,
        customerPhone,

        currency: 'ARS',
        subtotal,
        shippingTotal,
        total,

        lifecycleStatus: 'OPEN',
        paymentStatus: 'UNPAID',
        placedAt: new Date(),
      },
    })

    const fulfillmentBase = {
      orderId: createdOrder.id,
      branchId,
      status: 'PENDING' as const,
    }

    const fulfillmentData =
      fulfillment.type === 'DELIVERY'
        ? {
            ...fulfillmentBase,
            type: 'DELIVERY' as const,
            deliveryStatus: 'AWAITING_COURIER' as const,
            address: fulfillment.address as Prisma.InputJsonValue,
            deliveryNotes: fulfillment.deliveryNotes,
          }
        : fulfillment.type === 'PICKUP'
          ? {
              ...fulfillmentBase,
              type: 'PICKUP' as const,
              pickupStatus: 'IN_PREPARATION' as const,
              pickupNotes: fulfillment.pickupNotes,
            }
          : {
              ...fulfillmentBase,
              type: 'DIGITAL' as const,
              digitalStatus: 'PENDING' as const,
            }

    const fulfillmentRecord = await tx.orderFulfillment.create({ data: fulfillmentData })

    const productSnapshots = await tx.product.findMany({
      where: { id: { in: items.map((i) => i.productId) } },
      include: { variants: true },
    })

    const snapshotMap = new Map(
      productSnapshots.map((p) => [p.id, { name: p.name, isDigital: p.isDigital }])
    )

    const variantSnapshotMap = new Map(
      productSnapshots.flatMap((p) => p.variants.map((v) => [v.id, v.sku]))
    )

    const orderItemsData = items.map((item) => {
      const price = pricesMap.get(item.variantId)
      if (!price) throw new Error(`Price not found for variant ${item.variantId}`)

      const snapshot = snapshotMap.get(item.productId)
      if (!snapshot) throw new Error(`Product snapshot not found: ${item.productId}`)

      const lineSubtotal = price.mul(item.quantity)

      return {
        orderId: createdOrder.id,
        fulfillmentId: fulfillmentRecord.id,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,

        currency: 'ARS',
        unitPrice: price,
        price,
        lineSubtotal,
        lineDiscount: new Decimal(0),
        lineTax: new Decimal(0),
        lineTotal: lineSubtotal,

        productNameSnapshot: snapshot.name,
        variantSkuSnapshot: variantSnapshotMap.get(item.variantId) ?? null,
        isDigitalSnapshot: snapshot.isDigital,
      }
    })

    const createdItems = await Promise.all(
      orderItemsData.map((data) => tx.orderItem.create({ data }))
    )

    // Build a map from variantId → first created orderItemId for reservation linkage
    const variantToOrderItemId = new Map<string, string>()
    for (const createdItem of createdItems) {
      if (createdItem.variantId && !variantToOrderItemId.has(createdItem.variantId)) {
        variantToOrderItemId.set(createdItem.variantId, createdItem.id)
      }
    }

    // Create InventoryReservation rows aggregated by variant, linked to orderItemId
    const quantitiesByVariant = new Map<string, number>()
    for (const item of items) {
      quantitiesByVariant.set(
        item.variantId,
        (quantitiesByVariant.get(item.variantId) ?? 0) + item.quantity
      )
    }

    const variants = await tx.productVariant.findMany({
      where: { id: { in: Array.from(quantitiesByVariant.keys()) } },
      include: { product: { select: { trackInventory: true } } },
    })

    const trackMap = new Map(variants.map((v) => [v.id, v.product.trackInventory]))

    for (const [variantId, quantity] of quantitiesByVariant.entries()) {
      if (!trackMap.get(variantId)) continue
      await createInventoryReservation(tx, {
        orderId: createdOrder.id,
        orderItemId: variantToOrderItemId.get(variantId) ?? null,
        branchId,
        variantId,
        quantity,
      })
    }

    const eventData = createOrderEventData(createdOrder.id, userId, {
      eventType: 'CREATED',
      metadata: {
        channel: 'STOREFRONT',
        itemCount: items.length,
        total: total.toNumber(),
        branchId,
      },
    })

    await tx.orderEvent.create({ data: eventData })

    return createdOrder
  })

  return {
    orderId: result.id,
    saleNumber: result.saleNumber,
    total: result.total.toNumber(),
    createdAt: result.createdAt.toISOString(),
    lifecycleStatus: result.lifecycleStatus,
    paymentStatus: result.paymentStatus,
  }
}
