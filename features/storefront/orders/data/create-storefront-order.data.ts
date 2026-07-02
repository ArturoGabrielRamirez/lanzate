import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { createInventoryReservation } from '@/features/sales/data/create-inventory-reservation.data'
import { getLastSaleNumberData } from '@/features/sales/data/get-last-sale-number.data'
import { getVariantPricesData } from '@/features/sales/data/get-variant-prices.data'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { computeAvailableQuantity } from '@/features/storefront/orders/data/get-available-quantity.data'
import type {
  CreateStorefrontOrderInput,
  CreateStorefrontOrderResult,
} from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

import type { PrismaClient } from '@prisma/client'

const { Decimal, sql } = Prisma

interface CreateStorefrontOrderDataInput {
  userId: string | null
  input: CreateStorefrontOrderInput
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
 */
export async function createStorefrontOrderData(
  params: CreateStorefrontOrderDataInput
): Promise<CreateStorefrontOrderResult> {
  const { userId, input } = params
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

    const total = subtotal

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
