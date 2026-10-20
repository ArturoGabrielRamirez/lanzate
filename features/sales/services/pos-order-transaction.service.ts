'use server'

import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { deductBatchInventoryFifo, InsufficientBatchStockError } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo'
import { ORDER_ERROR_MESSAGES, ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import { createOrderFulfillmentsData } from '@/features/sales/data/create-order-fulfillments.data'
import { createOrderItemsData } from '@/features/sales/data/create-order-items.data'
import { createOrderData } from '@/features/sales/data/create-order.data'
import { getLastSaleNumberData } from '@/features/sales/data/get-last-sale-number.data'
import { getVariantPricesData } from '@/features/sales/data/get-variant-prices.data'
import { reserveOrderInventoryData } from '@/features/sales/data/reserve-order-inventory.data'
import { validateVariantAvailabilityData } from '@/features/sales/data/validate-variant-availability.data'
import type { PosOrderInput, PosOrderResult } from '@/features/sales/types'
import { calculateOrderTotal } from '@/features/sales/utils/calculate-order-total'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

/**
 * Create POS Order Transaction
 *
 * Executes the full POS order creation inside a single Prisma transaction.
 * This is the core business logic layer — it decides WHICH steps to run
 * based on checkoutMode, delegating each step to a focused data function.
 *
 * ─── Transaction steps (always run) ───────────────────────────────────────
 *
 * 1. getVariantPricesData    — fetches DB prices for all items with variantId
 * 2. calculateOrderTotal     — computes subtotal/total (DB prices + customUnitPrice)
 * 3. createOrderData         — creates the Order record (lifecycleStatus=OPEN|QUOTE)
 * 4. createOrderFulfillmentsData — creates OrderFulfillment(s), returns fulfillmentMap
 * 5. createOrderItemsData    — creates OrderItems with price snapshots + fulfillmentId
 *
 * ─── Mode-specific steps ──────────────────────────────────────────────────
 *
 * PAID
 *   addOrderPaymentData → validates stock availability, deducts variantInventory,
 *   creates InventoryMovement(SALE_DEDUCT), recalculates paymentStatus, calls
 *   maybeCompleteOrderLifecycle (OPEN → COMPLETED for instant PICKUP).
 *   If no payments[] provided, defaults to a single CASH payment for the full total.
 *
 * RESERVED
 *   validateVariantAvailabilityData per item → ensures stock exists before reserving.
 *   reserveOrderInventoryData → creates InventoryReservation rows (soft hold, no deduction).
 *   Optional addOrderPaymentData for seña (partial payment) — stock NOT deducted yet
 *   because the order is not yet terminal.
 *
 * PREORDER
 *   addOrderPaymentData with skipInventoryDeduction=true → captures payment without
 *   touching variantInventory. Fulfillment is AWAITING_STOCK.
 *
 * UNPAID / QUOTE
 *   No stock touch, no payment. Order stays OPEN (or QUOTE for QUOTE mode).
 *
 * ─── After transaction ────────────────────────────────────────────────────
 *
 * A final findUnique outside the transaction fetches the committed state for
 * clean serialization (avoids returning Prisma internal transaction proxies).
 *
 * ─── Concurrency ──────────────────────────────────────────────────────────
 *
 * - SET LOCAL lock_timeout = '10s' prevents indefinite waits on row locks.
 * - The branch row is read with FOR SHARE, not a plain SELECT — it has to
 *   contend with deleteBranchService/transferMainAndDeleteBranchService's
 *   FOR UPDATE on the same row, closing the race where a branch gets
 *   archived in the instant between those services' open-orders check and
 *   their deletedAt write (docs/account-store-branch-lifecycle.md §3.2).
 * - variantIds are sorted alphabetically before locking in addOrderPaymentData
 *   to prevent deadlocks on concurrent transactions touching the same variants.
 * - saleNumber is generated OUTSIDE the transaction to avoid holding a gap lock
 *   on the orders table. P2002 collisions are handled by the retry loop in
 *   createPosOrderService.
 *
 * Called by: createPosOrderService
 */
export async function createPosOrderTransaction(
  userId: string,
  orderInput: PosOrderInput
): Promise<PosOrderResult> {
  const { storeId, branchId, items, checkoutMode = 'PAID', payments, fulfillmentType = 'PICKUP' } = orderInput

  // Generate sale number OUTSIDE transaction (avoids holding a lock)
  const saleNumber = await getLastSaleNumberData(storeId)

  const order = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`

    // FOR SHARE (not a plain SELECT) so this participates in the same lock
    // protocol as deleteBranchService/transferMainAndDeleteBranchService's
    // FOR UPDATE on the same row — whichever transaction gets there first
    // makes the other wait instead of both reading a stale pre-commit state.
    // Without this, a sale could be created at a branch in the instant
    // between that service's open-orders check and its deletedAt write — a
    // plain SELECT never blocks on another transaction's row lock under
    // Postgres MVCC, so the two sides would just race past each other.
    const lockedBranches = await tx.$queryRaw<
      { id: string; storeId: string; deletedAt: Date | null; supportsDelivery: boolean; supportsPickup: boolean }[]
    >(Prisma.sql`
      SELECT id, store_id AS "storeId", deleted_at AS "deletedAt", supports_delivery AS "supportsDelivery", supports_pickup AS "supportsPickup"
      FROM "branches"
      WHERE id = ${branchId}
      FOR SHARE
    `)
    const branch = lockedBranches[0] ?? null

    if (!branch || branch.deletedAt || branch.storeId !== storeId) {
      throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    }

    if (fulfillmentType === 'DELIVERY' && !branch.supportsDelivery) {
      throw new Error(ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
    }

    if (fulfillmentType === 'PICKUP' && !branch.supportsPickup) {
      throw new Error(ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
    }

    // 1. Fetch prices from DB for all items that have a variantId
    const variantIds = items
      .map((i) => i.variantId)
      .filter((id): id is string => id !== null)

    const pricesMap = variantIds.length > 0
      ? await getVariantPricesData(variantIds, tx)
      : new Map<string, Prisma.Decimal>()

    // 2. Calculate totals (DB prices for variants, customUnitPrice for custom items)
    const subtotal = calculateOrderTotal(items, pricesMap)
    const taxAmount = orderInput.taxRate
      ? subtotal.mul(new Prisma.Decimal(orderInput.taxRate).div(100))
      : new Prisma.Decimal(0)
    const total = subtotal.add(taxAmount).add(orderInput.shippingTotal ?? 0)

    // Compute discountTotal as the sum of per-item event price discounts
    const discountTotal = items.reduce((sum, item) => {
      if (!item.variantId || item.eventPrice === undefined) return sum
      const dbPrice = pricesMap.get(item.variantId)
      if (!dbPrice) return sum
      const effectivePrice = item.eventPrice < dbPrice.toNumber() ? item.eventPrice : dbPrice.toNumber()
      const lineDiscount = (dbPrice.toNumber() - effectivePrice) * item.quantity
      return sum.add(new Prisma.Decimal(lineDiscount))
    }, new Prisma.Decimal(0))

    // 3. Create the Order record
    const createdOrder = await createOrderData({ tx, userId, orderInput, saleNumber, subtotal, total, discountTotal })

    // 4. Create fulfillment(s)
    const fulfillmentMap = await createOrderFulfillmentsData({
      tx,
      orderId: createdOrder.id,
      orderInput,
    })

    // 5. Create items with snapshots — createOrderItemsData returns the
    // created rows in the same order as `items` (see its own comment for
    // why this is safe), so FIFO batch deduction below can correlate each
    // cart line with its OrderItem.id.
    const createdOrderItems = await createOrderItemsData({
      tx,
      orderId: createdOrder.id,
      items,
      pricesMap,
      fulfillmentMap,
    })

    // 6. Mode-specific logic ─────────────────────────────────────────────────

    if (checkoutMode === 'PAID') {
      // addOrderPaymentData validates stock + deducts + recalculates + completes lifecycle
      const resolvedPayments = payments && payments.length > 0
        ? payments
        : [{ method: 'CASH' as const, amount: total.toNumber() }]

      await addOrderPaymentData({
        tx,
        orderId: createdOrder.id,
        branchId,
        payments: resolvedPayments,
        createdByUserId: userId,
      })

      // FIFO batch deduction: for products that track expiry, deduct from nearest-expiry batch first
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (!item.variantId) continue

        // Check if variant's product tracks expiry
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          select: { product: { select: { tracksExpiry: true } } },
        })

        if (variant?.product.tracksExpiry === true) {
          try {
            await deductBatchInventoryFifo({
              variantId: item.variantId,
              branchId,
              quantityToDeduct: item.quantity,
              orderItemId: createdOrderItems[i].id,
              tx,
            })
          } catch (err) {
            if (err instanceof InsufficientBatchStockError) {
              // Non-fatal: batch state may be out of sync with general inventory.
              // Log warning but do NOT block the POS sale.
              console.warn(
                '[FIFO] Insufficient batch stock for variant',
                item.variantId,
                '—',
                err.message,
              )
            } else {
              throw err
            }
          }
        }
      }
    }

    if (checkoutMode === 'RESERVED') {
      // Validate availability and reserve stock (soft hold, no deduction).
      // Sorted by variantId before locking (validateVariantAvailabilityData
      // takes a FOR UPDATE row lock) to avoid deadlocking against another
      // transaction that locks the same two variants in the opposite order.
      const sortedItems = [...items].sort((a, b) =>
        (a.variantId ?? '').localeCompare(b.variantId ?? '')
      )
      for (const item of sortedItems) {
        if (item.variantId) {
          await validateVariantAvailabilityData(item.variantId, item.quantity, branchId, tx)
        }
      }

      // Fetch created item IDs for reservation linking
      const createdItems = await tx.orderItem.findMany({
        where: { orderId: createdOrder.id },
        select: { id: true, variantId: true },
      })

      await reserveOrderInventoryData({
        tx,
        orderId: createdOrder.id,
        orderItems: createdItems,
        items,
        branchId,
      })

      // Optional seña payment (partial) — creates PARTIALLY_PAID, no stock deduction yet
      if (payments && payments.length > 0) {
        await addOrderPaymentData({
          tx,
          orderId: createdOrder.id,
          branchId,
          payments,
          createdByUserId: userId,
        })
      }
    }

    if (checkoutMode === 'PREORDER') {
      // No stock check — stock doesn't exist yet. Payment captured without inventory deduction.
      if (payments && payments.length > 0) {
        await addOrderPaymentData({
          tx,
          orderId: createdOrder.id,
          branchId,
          payments,
          createdByUserId: userId,
          skipInventoryDeduction: true,
        })
      }
    }

    // UNPAID: order stays open, no payment, no stock touch
    // QUOTE:  order stays as QUOTE lifecycle, no payment, no stock touch

    // 7. Audit event
    await tx.orderEvent.create({
      data: createOrderEventData(createdOrder.id, userId, {
        eventType: 'CREATED',
        metadata: {
          channel: 'POS',
          itemCount: items.length,
          total: total.toNumber(),
          branchId,
        },
      }),
    })

    return createdOrder
  })

  // Fetch final state outside transaction for clean serialization
  const completeOrder = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: true },
  })

  if (!completeOrder) throw new Error('Order not found after creation')

  const itemCount = completeOrder.items.reduce((sum, item) => sum + item.quantity, 0)

  return {
    orderId: completeOrder.id,
    saleNumber: completeOrder.saleNumber,
    total: completeOrder.total.toNumber(),
    itemCount,
    createdAt: completeOrder.createdAt.toISOString(),
    lifecycleStatus: completeOrder.lifecycleStatus,
    paymentStatus: completeOrder.paymentStatus,
  }
}
