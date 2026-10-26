'use server'

import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { deductBatchInventoryFifo, InsufficientBatchStockError } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo'
import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import { ORDER_ERROR_MESSAGES, ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import { createOrderFulfillmentsData } from '@/features/sales/data/create-order-fulfillments.data'
import { createOrderItemsData } from '@/features/sales/data/create-order-items.data'
import { createOrderData } from '@/features/sales/data/create-order.data'
import { findActiveStoreBranchData } from '@/features/sales/data/find-active-store-branch.data'
import { getLastSaleNumberData } from '@/features/sales/data/get-last-sale-number.data'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { reserveOrderInventoryData } from '@/features/sales/data/reserve-order-inventory.data'
import { validateVariantAvailabilityData } from '@/features/sales/data/validate-variant-availability.data'
import type { PosOrderInput, PosOrderResult, PricedPosOrderLine } from '@/features/sales/types'
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types'
import { checkPaymentMethodsAllowed } from '@/features/sales/utils/check-payment-methods-allowed'
import { computeOrderTotals } from '@/features/sales/utils/compute-order-totals'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { detectPriceChanges } from '@/features/sales/utils/detect-price-changes'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { resolveOfflineMoment } from '@/features/sales/utils/resolve-offline-moment'
import { validatePosPayments } from '@/features/sales/utils/validate-pos-payments'
import { prisma } from '@/lib/prisma'

/**
 * Create POS Order Transaction
 *
 * Executes the full POS order creation inside a single Prisma transaction.
 * This is the core business logic layer — it decides WHICH steps to run
 * based on checkoutMode, delegating each step to a focused data function.
 *
 * ─── Pricing (the server never trusts amounts from the screen) ─────────────
 *
 * 1. resolveEffectivePricesBatch — list + campaign price per variant (store-scoped,
 *    campaigns evaluated now, or at the offline moment for queued sales)
 * 2. computeOrderTotals      — subtotal/discount/tax/shipping/total from store config
 * 3. detectPriceChanges      — compares against what the cashier saw (PROMO_ENDED /
 *    PRICES_CHANGED); minimum order (except quotes)
 * 4. validatePosPayments + checkPaymentMethodsAllowed — coverage, cash change kept
 *    apart, enabled methods. Offline replays record warnings instead of throwing.
 *
 * ─── Transaction steps (always run) ───────────────────────────────────────
 *
 * 5. createOrderData         — creates the Order record (lifecycleStatus=OPEN|QUOTE)
 * 6. createOrderFulfillmentsData — creates OrderFulfillment(s), returns fulfillmentMap
 * 7. createOrderItemsData    — creates OrderItems with price snapshots + fulfillmentId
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
  const { storeId, branchId, items, checkoutMode = 'PAID', payments = [], fulfillmentType = 'PICKUP' } = orderInput

  const moment = resolveOfflineMoment(orderInput.offlineQueuedAt)
  const context = await getPosOrderContextData(storeId, branchId)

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
      {
        id: string
        storeId: string
        deletedAt: Date | null
        supportsDelivery: boolean
        supportsPickup: boolean
        deliveryFlatRate: Prisma.Decimal | null
        deliveryFreeAbove: Prisma.Decimal | null
      }[]
    >(Prisma.sql`
      SELECT id, store_id AS "storeId", deleted_at AS "deletedAt", supports_delivery AS "supportsDelivery", supports_pickup AS "supportsPickup",
             delivery_flat_rate AS "deliveryFlatRate", delivery_free_above AS "deliveryFreeAbove"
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

    if (orderInput.pickupBranchId && !(await findActiveStoreBranchData(tx, orderInput.pickupBranchId, storeId))) {
      throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
    }

    const warnings: OfflineSaleWarning[] = []
    if (moment.tooOld && moment.queuedAt) {
      warnings.push({ code: 'QUEUED_TOO_OLD', queuedAt: moment.queuedAt.toISOString() })
    }

    // 1. Price every line server-side (store-scoped; campaigns at `moment.at`)
    const resolvedPrices = await resolveEffectivePricesBatch(
      items.flatMap((i) => (i.variantId ? [{ variantId: i.variantId, productId: i.productId }] : [])),
      storeId,
      { tx, at: moment.at },
    )

    const pricedLines: Array<PricedPosOrderLine & { saleEventId: string | null }> = items.map((item) => {
      if (item.variantId) {
        const resolved = resolvedPrices.get(item.variantId)
        if (!resolved) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
        return {
          item,
          listPrice: resolved.listPrice,
          effectivePrice: resolved.effectivePrice,
          saleEventId: resolved.saleEventId,
        }
      }
      // Custom item (precio libre) — no catalog price, no campaign
      if (item.customUnitPrice == null) {
        throw new Error(`customUnitPrice is required for item without variantId (productId: ${item.productId})`)
      }
      return { item, listPrice: item.customUnitPrice, effectivePrice: item.customUnitPrice, saleEventId: null }
    })

    // 2. Totals with the store/branch configuration
    const totals = computeOrderTotals({
      lines: pricedLines.map((line, index) => ({
        key: String(index),
        listPrice: line.listPrice,
        effectivePrice: line.effectivePrice,
        quantity: line.item.quantity,
      })),
      taxRate: context.taxRate,
      shipping: {
        fulfillmentType,
        branchFlatRate: branch.deliveryFlatRate != null ? Number(branch.deliveryFlatRate) : null,
        branchFreeAbove: branch.deliveryFreeAbove != null ? Number(branch.deliveryFreeAbove) : null,
        storeFlatRate: context.settings.shippingFlatRate,
        storeFreeAbove: context.settings.shippingFreeAbove,
      },
      // Quotes are not sales yet — the minimum does not apply to them
      minimumOrderAmount: checkoutMode === 'QUOTE' ? null : context.settings.minimumOrderAmount,
    })

    // 3. Did prices change since the cashier built the cart?
    const productNames = await getProductNames(tx, storeId, items.map((i) => i.productId))
    const priceChanges = detectPriceChanges({
      lines: pricedLines.map((line, index) => ({
        key: String(index),
        productName: productNames.get(line.item.productId) ?? '',
        listPrice: line.listPrice,
        effectivePrice: line.effectivePrice,
        quantity: line.item.quantity,
        saleEventId: line.saleEventId,
        expectedUnitPrice: line.item.expectedUnitPrice,
        expectedSaleEventId: line.item.expectedSaleEventId,
      })),
      expectedTotal: orderInput.expectedTotal,
      total: totals.total,
    })

    if (priceChanges.kind) {
      if (!moment.offline) {
        if (priceChanges.kind === 'PROMO_ENDED') {
          const product = priceChanges.differences.map((d) => d.productName).join(', ')
          throw new PosOrderError(ORDER_ERROR_MESSAGES.PROMO_ENDED, { product })
        }
        throw new PosOrderError(ORDER_ERROR_MESSAGES.PRICES_CHANGED)
      }
      for (const difference of priceChanges.differences) {
        warnings.push({
          code: 'PRICE_DIFFERENCE',
          productName: difference.productName,
          expected: difference.expected,
          charged: difference.charged,
        })
      }
      if (priceChanges.differences.length === 0 && orderInput.expectedTotal !== undefined) {
        warnings.push({ code: 'TOTAL_DIFFERENCE', expected: orderInput.expectedTotal, charged: totals.total })
      }
    }

    if (totals.belowMinimum && context.settings.minimumOrderAmount != null) {
      if (!moment.offline) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.BELOW_MINIMUM, { minimum: context.settings.minimumOrderAmount })
      }
      warnings.push({ code: 'BELOW_MINIMUM', minimum: context.settings.minimumOrderAmount })
    }

    // 4. Payments: coverage, cash change, enabled methods
    const paymentResult = validatePosPayments({ checkoutMode, total: totals.total, payments, offline: moment.offline })
    warnings.push(...paymentResult.warnings)

    const offendingMethod = checkPaymentMethodsAllowed({
      payments: paymentResult.payments,
      branchMethods: context.branchMethods,
      fiadoEnabled: context.settings.fiadoEnabled,
      multiplePaymentsEnabled: context.settings.multiplePaymentsEnabled,
    })
    if (offendingMethod) {
      if (!moment.offline) {
        if (offendingMethod === 'MULTIPLE') throw new PosOrderError(ORDER_ERROR_MESSAGES.MULTIPLE_PAYMENTS_NOT_ENABLED)
        throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED, { method: offendingMethod })
      }
      warnings.push({ code: 'METHOD_NOT_ENABLED', method: offendingMethod })
    }

    // 5. Create the Order record
    const createdOrder = await createOrderData({
      tx,
      userId,
      orderInput,
      saleNumber,
      subtotal: new Prisma.Decimal(totals.subtotal),
      discountTotal: new Prisma.Decimal(totals.discountTotal),
      taxTotal: new Prisma.Decimal(totals.taxTotal),
      shippingTotal: new Prisma.Decimal(totals.shippingTotal),
      total: new Prisma.Decimal(totals.total),
      placedAt: moment.queuedAt ?? new Date(),
    })

    // 6. Create fulfillment(s)
    const fulfillmentMap = await createOrderFulfillmentsData({
      tx,
      orderId: createdOrder.id,
      orderInput,
    })

    // 7. Create items with snapshots — createOrderItemsData returns the
    // created rows in the same order as `lines` (see its own comment for
    // why this is safe), so FIFO batch deduction below can correlate each
    // cart line with its OrderItem.id.
    const createdOrderItems = await createOrderItemsData({
      tx,
      orderId: createdOrder.id,
      storeId,
      lines: pricedLines,
      fulfillmentMap,
    })

    // 8. Mode-specific logic ─────────────────────────────────────────────────

    if (checkoutMode === 'PAID') {
      // addOrderPaymentData validates stock + deducts + recalculates + completes lifecycle.
      // Offline sales charged short still deduct stock: the goods already left.
      await addOrderPaymentData({
        tx,
        orderId: createdOrder.id,
        branchId,
        payments: paymentResult.payments,
        createdByUserId: userId,
        forceInventoryDeduction: moment.offline,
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
      if (paymentResult.payments.length > 0) {
        await addOrderPaymentData({
          tx,
          orderId: createdOrder.id,
          branchId,
          payments: paymentResult.payments,
          createdByUserId: userId,
        })
      }
    }

    if (checkoutMode === 'PREORDER') {
      // No stock check — stock doesn't exist yet. Payment captured without inventory deduction.
      if (paymentResult.payments.length > 0) {
        await addOrderPaymentData({
          tx,
          orderId: createdOrder.id,
          branchId,
          payments: paymentResult.payments,
          createdByUserId: userId,
          skipInventoryDeduction: true,
        })
      }
    }

    // UNPAID: order stays open, no payment, no stock touch
    // QUOTE:  order stays as QUOTE lifecycle, no payment, no stock touch

    // 9. Audit event
    await tx.orderEvent.create({
      data: createOrderEventData(createdOrder.id, userId, {
        eventType: 'CREATED',
        metadata: {
          channel: 'POS',
          itemCount: items.length,
          total: totals.total,
          branchId,
          saleEventIds: pricedLines.map((line) => line.saleEventId),
          ...(moment.offline
            ? {
                offline: {
                  queuedAt: moment.queuedAt?.toISOString() ?? null,
                  evaluatedAt: moment.at.toISOString(),
                  warnings,
                },
              }
            : {}),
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

async function getProductNames(
  tx: PrismaTransactionClient,
  storeId: string,
  productIds: string[],
): Promise<Map<string, string>> {
  const products = await tx.product.findMany({
    where: { id: { in: [...new Set(productIds)] }, storeId },
    select: { id: true, name: true },
  })
  return new Map(products.map((p) => [p.id, p.name]))
}
