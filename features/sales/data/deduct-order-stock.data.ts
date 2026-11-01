import { Prisma } from '@prisma/client'

import { getUnsellableBatchQuantitiesData } from '@/features/product-expiry/data/get-unsellable-batch-quantities.data'
import { deductBatchInventoryFifo } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo'
import { computeSellableStock } from '@/features/product-expiry/utils/plan-batch-movements'
import { isStockTracked } from '@/features/products/utils/is-stock-tracked'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { consumeReservationById } from '@/features/sales/data/consume-reservation-by-id.data'
import { listOrderReservations } from '@/features/sales/data/list-order-reservations.data'
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data'
import type { DeductOrderStockInput, StockWarning } from '@/features/sales/types/order-stock.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

/**
 * Deduct Order Stock (data layer)
 *
 * The single place where a sale takes units out of stock and out of lots, for
 * every channel and payment flow (point 11): POS paid, pay later, change of
 * payment method, seña completion, storefront paid in person or by the
 * MercadoPago webhook.
 *
 * Per variant (sorted, to avoid deadlocks), after a FOR UPDATE lock on its
 * variant_inventory row:
 * - with an active reservation of this order → consumes it at its branch;
 * - otherwise → checks what is sellable at `branchId`: stock − other orders'
 *   reservations − held lots − expired lots. Expired units can be sold too: the
 *   POS checkout (`askBeforeExpired`) needs the cashier's confirmation
 *   (`confirmExpiredVariantIds`, else EXPIRED_CONFIRMATION_REQUIRED); later
 *   payments and offline replays take them (the goods already left) and note it.
 *   Beyond that → INSUFFICIENT_STOCK (offline too: the sale goes to review).
 * - decrements stock and writes one SALE_DEDUCT movement per order item (with
 *   orderItemId, so a restock knows exactly what each item took);
 * - products that track expiry also take the same quantity from lots
 *   (deductBatchInventoryFifo), never using the good units that cover other
 *   orders' reservations — stock keeps matching SUM(lots).
 *
 * Expired units sold, or lots that couldn't cover the sale, are recorded on the
 * order (NOTE_ADDED event, metadata.stockWarnings) instead of a console warning.
 *
 * Must be called inside a prisma.$transaction.
 */
export async function deductOrderStockData(input: DeductOrderStockInput): Promise<StockWarning[]> {
  const {
    tx,
    orderId,
    branchId,
    createdByUserId,
    askBeforeExpired = false,
    confirmExpiredVariantIds = [],
    tolerateShortStock = false,
    reservedOnly = false,
  } = input

  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { id: true, variantId: true, quantity: true, productNameSnapshot: true },
    orderBy: { createdAt: 'asc' },
  })
  const reservations = await listOrderReservations(tx, orderId, 'ACTIVE')
  const warnings: StockWarning[] = []

  const variantIds = Array.from(new Set(items.map((i) => i.variantId!))).sort()

  for (const variantId of variantIds) {
    const variantItems = items.filter((i) => i.variantId === variantId)
    const quantity = variantItems.reduce((sum, i) => sum + i.quantity, 0)
    const productName = variantItems[0].productNameSnapshot
    const reservation = reservations.find((r) => r.variant_id === variantId)
    if (reservedOnly && !reservation) continue
    const stockBranchId = reservation?.branch_id ?? branchId

    const variant = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: { trackInventory: true, product: { select: { trackInventory: true, tracksExpiry: true } } },
    })
    const tracked = !!variant && isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory })
    if (!tracked) {
      if (reservation) await consumeReservationById(tx, reservation.id)
      continue
    }
    const tracksExpiry = variant.product.tracksExpiry

    await tx.$executeRaw(
      Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${stockBranchId} FOR UPDATE`
    )

    const inventory = await tx.variantInventory.findUnique({
      where: { variantId_branchId: { variantId, branchId: stockBranchId } },
      select: { quantity: true },
    })
    const stock = inventory?.quantity ?? 0
    const reservedByOthers =
      (await sumActiveReservedQuantity(tx, variantId, stockBranchId)) - (reservation?.quantity ?? 0)
    const lots = tracksExpiry
      ? (await getUnsellableBatchQuantitiesData([variantId], stockBranchId, tx)).get(variantId)
      : undefined
    const held = lots?.held ?? 0
    const expired = lots?.expired ?? 0

    let deduct = quantity
    if (reservation) {
      // Reserved units are this order's — only drifted data can leave them uncovered
      if (stock < quantity) {
        if (!tolerateShortStock) {
          throw new Error(
            `Insufficient stock to consume reservation for variant ${variantId} at branch ${stockBranchId}. Available: ${stock}, Reserved: ${quantity}`
          )
        }
        deduct = Math.max(0, stock)
        warnings.push({ code: 'STOCK_SHORT', productName, quantity: quantity - deduct })
      }
    } else {
      const sellable = computeSellableStock({ stock, reserved: reservedByOthers, held, expired })
      if (quantity > sellable.available + sellable.expired) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK, {
          product: productName,
          available: sellable.available + sellable.expired,
          reserved: Math.max(0, reservedByOthers),
        })
      }
      const expiredNeeded = quantity - sellable.available
      if (expiredNeeded > 0 && askBeforeExpired && !confirmExpiredVariantIds.includes(variantId)) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED, {
          product: productName,
          count: expiredNeeded,
          variantId,
        })
      }
    }

    if (deduct > 0) {
      await tx.variantInventory.update({
        where: { variantId_branchId: { variantId, branchId: stockBranchId } },
        data: { quantity: { decrement: deduct } },
      })
    }

    // Good units this sale may take: the rest cover other orders' reservations
    let goodCap = Math.max(0, stock - held - expired - Math.max(0, reservedByOthers))
    let left = deduct
    let fromExpired = 0
    let missing = 0

    for (const item of variantItems) {
      const itemQuantity = Math.min(item.quantity, left)
      if (itemQuantity <= 0) break
      left -= itemQuantity

      await tx.inventoryMovement.create({
        data: {
          variantId,
          branchId: stockBranchId,
          type: 'SALE_DEDUCT',
          quantityDelta: -itemQuantity,
          orderId,
          orderItemId: item.id,
          createdByUserId,
        },
      })

      if (tracksExpiry) {
        const result = await deductBatchInventoryFifo({
          variantId,
          branchId: stockBranchId,
          quantityToDeduct: itemQuantity,
          orderItemId: item.id,
          goodCap,
          tx,
        })
        goodCap = Math.max(0, goodCap - (itemQuantity - result.fromExpired - result.missing))
        fromExpired += result.fromExpired
        missing += result.missing
      }
    }

    if (fromExpired > 0) {
      warnings.push({ code: 'EXPIRED_UNITS_SOLD', productName, quantity: fromExpired, confirmed: confirmExpiredVariantIds.includes(variantId) })
    }
    if (missing > 0) warnings.push({ code: 'BATCHES_SHORT', productName, quantity: missing })

    if (reservation) await consumeReservationById(tx, reservation.id)
  }

  if (warnings.length > 0) {
    await tx.orderEvent.create({
      data: createOrderEventData(orderId, createdByUserId, {
        eventType: 'NOTE_ADDED',
        message: 'Stock notes recorded by the sale (expired units sold or lots short).',
        metadata: { stockWarnings: warnings },
      }),
    })
  }

  return warnings
}
