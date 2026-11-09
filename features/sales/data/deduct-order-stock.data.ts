import { type Prisma } from '@prisma/client'

import { getUnsellableBatchQuantitiesData } from '@/features/product-expiry/data/get-unsellable-batch-quantities.data'
import { deductBatchInventoryFifo } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo'
import { computeSellableStock } from '@/features/product-expiry/utils/plan-batch-movements'
import { isStockTracked } from '@/features/products/utils/is-stock-tracked'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { applyVariantInventoryDeltasData } from '@/features/sales/data/apply-variant-inventory-deltas.data'
import { consumeReservationsByIdsData } from '@/features/sales/data/consume-reservations-by-ids.data'
import { listOrderReservations } from '@/features/sales/data/list-order-reservations.data'
import { listReservingSaleNumbersData } from '@/features/sales/data/list-reserving-sale-numbers.data'
import { lockVariantInventoriesData } from '@/features/sales/data/lock-variant-inventories.data'
import { releaseReservationsByIdsData } from '@/features/sales/data/release-reservations-by-ids.data'
import { sumActiveReservedQuantitiesData } from '@/features/sales/data/sum-active-reserved-quantities.data'
import type { DeductOrderStockInput, StockWarning } from '@/features/sales/types/order-stock.types'
import { isReservationExpired } from '@/features/sales/utils/active-reservation'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key'
import { lockBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data'

/**
 * Deduct Order Stock (data layer)
 *
 * The single place where a sale takes units out of stock and out of lots, for
 * every channel and payment flow (point 11): POS paid, pay later, change of
 * payment method, seña completion, storefront paid in person or by the
 * MercadoPago webhook.
 *
 * Stock leaves from the branch of each item's fulfillment (M3): the pickup
 * branch when the POS sells for pickup at another branch, otherwise the
 * sale's own branch (shipping and storefront orders share it with the order).
 *
 * Per variant (sorted, to avoid deadlocks), after a FOR UPDATE lock on its
 * variant_inventory row:
 * - with an active reservation of this order → consumes it at its branch;
 * - otherwise → checks what is sellable at the fulfillment branch: stock − other orders'
 *   reservations − held lots − expired lots. Expired units can be sold too: the
 *   POS checkout (`askBeforeExpired`) needs the cashier's confirmation
 *   (`confirmExpiredVariantIds`, else EXPIRED_CONFIRMATION_REQUIRED); later
 *   payments and offline replays take them (the goods already left) and note it.
 *   Beyond that → INSUFFICIENT_STOCK, except for offline replays (`offlineReplay`,
 *   M6): the goods already left, so the sale takes what the branch has and
 *   notes the rest.
 * - decrements stock and writes one SALE_DEDUCT movement per order item (with
 *   orderItemId, so a restock knows exactly what each item took);
 * - products that track expiry also take the same quantity from lots
 *   (deductBatchInventoryFifo), never using the good units that cover other
 *   orders' reservations — stock keeps matching SUM(lots). Stock without a lot
 *   (stock above SUM(lots)) is taken after the good lots and before any expired
 *   one (M9): the sellable count already took those units as good, so the
 *   cashier was never asked about them.
 *
 * Expired units sold, or lots that couldn't cover the sale, are recorded on the
 * order (NOTE_ADDED event, metadata.stockWarnings) instead of a console warning.
 *
 * Round trips (audit A3): the reads, locks, stock updates and movements are
 * done for all variants at once — a few queries per sale instead of ~8 per
 * cart line, which ran a 10-line sale past the transaction timeout. Only the
 * lot consumption of expiry-tracked products still goes item by item.
 *
 * Must be called inside a prisma.$transaction.
 */
export async function deductOrderStockData(input: DeductOrderStockInput): Promise<StockWarning[]> {
  const {
    tx,
    orderId,
    createdByUserId,
    askBeforeExpired = false,
    confirmExpiredVariantIds = [],
    tolerateShortStock = false,
    reservedOnly = false,
    offlineReplay = false,
  } = input

  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { id: true, variantId: true, quantity: true, productNameSnapshot: true, fulfillment: { select: { branchId: true } } },
    orderBy: { createdAt: 'asc' },
  })
  // A reservation past its deadline no longer holds stock (block 3): it's
  // released here, and that line goes through the normal availability check —
  // its units may have been sold in the meantime.
  const now = new Date()
  const activeReservations = await listOrderReservations(tx, orderId, 'ACTIVE')
  const reservations = activeReservations.filter((r) => !isReservationExpired(r, now))
  const expiredReservations = activeReservations.filter((r) => isReservationExpired(r, now))
  await releaseReservationsByIdsData(tx, expiredReservations.map((r) => r.id))
  const warnings: StockWarning[] = []
  // Offline replay shortages (M6) — returned for the offline warnings, not noted here
  const replayWarnings: StockWarning[] = []
  const uncoveredByKey = new Map<string, { productName: string; quantity: number }>()

  const variantIds = Array.from(new Set(items.map((i) => i.variantId!))).sort()
  const variantRows = await tx.productVariant.findMany({
    where: { id: { in: variantIds } },
    select: { id: true, trackInventory: true, product: { select: { trackInventory: true, tracksExpiry: true } } },
  })
  const variantById = new Map(variantRows.map((v) => [v.id, v]))

  // One entry per variant this call deducts, in variant order
  const plan = variantIds.flatMap((variantId) => {
    const variantItems = items.filter((i) => i.variantId === variantId)
    const reservation = reservations.find((r) => r.variant_id === variantId)
    const expiredReservation = reservation ? undefined : expiredReservations.find((r) => r.variant_id === variantId)
    if (reservedOnly && !reservation && !expiredReservation) return []
    const variant = variantById.get(variantId)
    return [{
      variantId,
      variantItems,
      quantity: variantItems.reduce((sum, i) => sum + i.quantity, 0),
      productName: variantItems[0].productNameSnapshot,
      reservation,
      reservationExpired: !!expiredReservation,
      // Every fulfillment of an order shares its branch (createOrderFulfillmentsData)
      stockBranchId: reservation?.branch_id ?? expiredReservation?.branch_id ?? variantItems[0].fulfillment.branchId,
      tracked: !!variant && isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory }),
      tracksExpiry: !!variant?.product.tracksExpiry,
    }]
  })
  const tracked = plan.filter((entry) => entry.tracked)
  const pairs = tracked.map((entry) => ({ variantId: entry.variantId, branchId: entry.stockBranchId }))

  // The branches first, then every stock row (sorted, one query), then read what
  // each needs — the order every stock writer uses (sales-bajo-stock-lock-order.md):
  // a transfer or a branch close at the same instant goes first or waits. A new
  // sale already holds its branch from the start; pay later, handing over unpaid,
  // the Mercado Pago webhook and reopening didn't, and asked for it only when
  // writing the movements, with the stock rows held (deadlock).
  await lockBranchesForStockData(tx, pairs.map((pair) => pair.branchId))
  const stockByKey = await lockVariantInventoriesData(tx, pairs)
  const reservedByKey = await sumActiveReservedQuantitiesData(tx, pairs)
  const lotsByKey = new Map<string, { held: number; expired: number; total: number }>()
  const expiryBranches = Array.from(new Set(tracked.filter((e) => e.tracksExpiry).map((e) => e.stockBranchId)))
  for (const lotBranchId of expiryBranches) {
    const expiryVariantIds = tracked.filter((e) => e.tracksExpiry && e.stockBranchId === lotBranchId).map((e) => e.variantId)
    const lots = await getUnsellableBatchQuantitiesData(expiryVariantIds, lotBranchId, tx)
    for (const [variantId, entry] of lots) lotsByKey.set(variantBranchKey(variantId, lotBranchId), entry)
  }

  // Validate every line before writing anything — same checks and errors, in the same order
  const deductions = tracked.map((entry) => {
    const { variantId, quantity, productName, reservation, stockBranchId } = entry
    const key = variantBranchKey(variantId, stockBranchId)
    const stock = stockByKey.get(key) ?? 0
    const reservedByOthers = (reservedByKey.get(key) ?? 0) - (reservation?.quantity ?? 0)
    const lots = entry.tracksExpiry ? lotsByKey.get(key) : undefined
    const held = lots?.held ?? 0
    const expired = lots?.expired ?? 0

    let deduct = quantity
    // Good units this sale may take: the rest cover other orders' reservations
    let goodCap = Math.max(0, stock - held - expired - Math.max(0, reservedByOthers))
    if (reservation) {
      // An offline seña may hold fewer units than it sells (M6): the part
      // without a hold has to fit in what is sellable, like any sale
      const unheld = quantity - reservation.quantity
      if (unheld > 0 && !tolerateShortStock && !offlineReplay) {
        const sellable = computeSellableStock({ stock: stock - reservation.quantity, reserved: Math.max(0, reservedByOthers), held, expired })
        if (unheld > sellable.available + sellable.expired) {
          throw new PosOrderError(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK, {
            product: productName,
            available: reservation.quantity + sellable.available + sellable.expired,
            reserved: Math.max(0, reservedByOthers),
          })
        }
      }
      // Reserved units are this order's — only drifted data can leave them uncovered
      if (stock < quantity) {
        if (!tolerateShortStock) {
          // Units apartadas that left anyway (transferred or written off before A8): a
          // message the cashier can act on, not an internal error
          throw new PosOrderError(ORDER_ERROR_MESSAGES.RESERVED_STOCK_GONE, { product: productName, available: Math.max(0, stock) })
        }
        deduct = Math.max(0, stock)
        warnings.push({ code: 'STOCK_SHORT', productName, quantity: quantity - deduct })
      }
      // The lot that covered the reservation may have expired while the order
      // waited (M10): whoever is handing it over is asked, like any POS sale
      const goodForThisOrder = Math.max(0, stock - held - expired - Math.max(0, reservedByOthers))
      const expiredNeeded = Math.min(deduct, quantity) - goodForThisOrder
      if (expiredNeeded > 0 && askBeforeExpired && !confirmExpiredVariantIds.includes(variantId)) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED, {
          product: productName,
          count: expiredNeeded,
          variantId,
        })
      }
    } else {
      const sellable = computeSellableStock({ stock, reserved: reservedByOthers, held, expired })
      if (entry.reservationExpired && tolerateShortStock && quantity > sellable.available + sellable.expired) {
        // Paid online after the reservation expired (webhook): the money is in,
        // so take what's left and note the rest, like a reservation left uncovered
        deduct = Math.max(0, sellable.available + sellable.expired)
        warnings.push({ code: 'STOCK_SHORT', productName, quantity: quantity - deduct })
      } else if (offlineReplay && quantity > sellable.available + sellable.expired) {
        // Charged offline, the goods already left (M6): whatever the branch
        // physically has — apartadas included, held lots never — and the rest noted
        deduct = Math.min(quantity, Math.max(0, stock - held))
        const fromReserved = Math.max(0, deduct - sellable.available - sellable.expired)
        if (fromReserved > 0) {
          goodCap = Math.max(0, stock - held - expired)
          uncoveredByKey.set(key, { productName, quantity: fromReserved })
        }
        if (quantity > deduct) replayWarnings.push({ code: 'STOCK_SHORT', productName, quantity: quantity - deduct })
      } else if (quantity > sellable.available + sellable.expired) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK, {
          product: productName,
          available: sellable.available + sellable.expired,
          reserved: Math.max(0, reservedByOthers),
        })
      }
      const expiredNeeded = Math.min(quantity, deduct) - sellable.available
      if (expiredNeeded > 0 && askBeforeExpired && !confirmExpiredVariantIds.includes(variantId)) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED, {
          product: productName,
          count: expiredNeeded,
          variantId,
        })
      }
    }

    // Stock without a lot behind it (M9) — a variant without lots has all of it so
    const untracked = Math.max(0, stock - (lots?.total ?? 0))
    return { entry, deduct, goodCap, untracked }
  })

  await applyVariantInventoryDeltasData(
    tx,
    deductions.map(({ entry, deduct }) => ({ variantId: entry.variantId, branchId: entry.stockBranchId, delta: -deduct })),
  )

  const movements: Prisma.InventoryMovementCreateManyInput[] = []
  for (const { entry, deduct, goodCap: initialGoodCap, untracked: initialUntracked } of deductions) {
    const { variantId, variantItems, productName, stockBranchId, tracksExpiry } = entry
    let goodCap = initialGoodCap
    let untracked = initialUntracked
    let left = deduct
    let fromExpired = 0
    let missing = 0

    for (const item of variantItems) {
      const itemQuantity = Math.min(item.quantity, left)
      if (itemQuantity <= 0) break
      left -= itemQuantity

      movements.push({
        variantId,
        branchId: stockBranchId,
        type: 'SALE_DEDUCT',
        quantityDelta: -itemQuantity,
        orderId,
        orderItemId: item.id,
        createdByUserId,
      })

      if (tracksExpiry) {
        const result = await deductBatchInventoryFifo({
          variantId,
          branchId: stockBranchId,
          quantityToDeduct: itemQuantity,
          orderItemId: item.id,
          goodCap,
          untracked,
          tx,
        })
        goodCap = Math.max(0, goodCap - (itemQuantity - result.fromExpired - result.missing))
        untracked -= result.fromUntracked
        fromExpired += result.fromExpired
        // Units without a lot also left no lot behind: the same "lots short" note
        missing += result.fromUntracked + result.missing
      }
    }

    if (fromExpired > 0) {
      warnings.push({ code: 'EXPIRED_UNITS_SOLD', productName, quantity: fromExpired, confirmed: confirmExpiredVariantIds.includes(variantId) })
    }
    if (missing > 0) warnings.push({ code: 'BATCHES_SHORT', productName, quantity: missing })
  }

  if (movements.length > 0) await tx.inventoryMovement.createMany({ data: movements })

  // Which orders lost units to an offline replay (M6), by sale number
  if (uncoveredByKey.size > 0) {
    const uncoveredPairs = deductions
      .filter(({ entry }) => uncoveredByKey.has(variantBranchKey(entry.variantId, entry.stockBranchId)))
      .map(({ entry }) => ({ variantId: entry.variantId, branchId: entry.stockBranchId }))
    const saleNumbersByKey = await listReservingSaleNumbersData(tx, uncoveredPairs, orderId)
    for (const [key, { productName, quantity }] of uncoveredByKey) {
      replayWarnings.push({ code: 'RESERVATIONS_UNCOVERED', productName, quantity, saleNumbers: saleNumbersByKey.get(key) ?? [] })
    }
  }

  // Untracked variants just release their hold; tracked ones consumed it above
  await consumeReservationsByIdsData(
    tx,
    plan.flatMap((entry) => (entry.reservation ? [entry.reservation.id] : [])),
  )

  if (warnings.length > 0) {
    await tx.orderEvent.create({
      data: createOrderEventData(orderId, createdByUserId, {
        eventType: 'NOTE_ADDED',
        message: 'Stock notes recorded by the sale (expired units sold or lots short).',
        metadata: { stockWarnings: warnings },
      }),
    })
  }

  return [...warnings, ...replayWarnings]
}
