'use server'

import { Prisma } from '@prisma/client'

import { createCashShiftAdjustmentsData } from '@/features/cash-registers/data/create-cash-shift-adjustments.data'
import { getStoreCashSettingsData } from '@/features/cash-registers/data/get-store-cash-settings.data'
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service'
import { resolvePaymentCashShift } from '@/features/cash-registers/services/resolve-payment-cash-shift.service'
import type { ResolvePaymentCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import { isCashRegistersAvailable } from '@/features/cash-registers/utils/is-cash-registers-available'
import { sumPaymentsByMethod } from '@/features/cash-registers/utils/sum-payments-by-method'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import type { PrismaTransactionClient } from '@/features/global/types'
import { verifyPosMpPaymentsService } from '@/features/marketplace/services/verify-pos-mp-payments.service'
import { fireNotification } from '@/features/notifications/utils/fire-notification'
import { ORDER_ERROR_MESSAGES, ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import { createOrderFulfillmentsData } from '@/features/sales/data/create-order-fulfillments.data'
import { createOrderItemsData } from '@/features/sales/data/create-order-items.data'
import { createOrderData } from '@/features/sales/data/create-order.data'
import { findPickupBranchData } from '@/features/sales/data/find-pickup-branch.data'
import { findStorefrontPaymentMethodData } from '@/features/sales/data/find-storefront-payment-method.data'
import { getNextSaleNumberData } from '@/features/sales/data/get-next-sale-number.data'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { reserveOrderInventoryData } from '@/features/sales/data/reserve-order-inventory.data'
import { resolveOrderLinesData } from '@/features/sales/data/resolve-order-lines.data'
import { validateVariantAvailabilityData } from '@/features/sales/data/validate-variant-availability.data'
import { pricePosCartService } from '@/features/sales/services/price-pos-cart.service'
import { sendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service'
import type { CreateOrderTransactionInput, PosOrderResult } from '@/features/sales/types'
import type { OfflineSaleWarning } from '@/features/sales/types/pos-order-rules.types'
import { checkPayLaterAllowed } from '@/features/sales/utils/check-pay-later-allowed'
import { checkPaymentMethodsAllowed } from '@/features/sales/utils/check-payment-methods-allowed'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { detectPriceChanges } from '@/features/sales/utils/detect-price-changes'
import { getExpectedSaleEventIds } from '@/features/sales/utils/get-expected-sale-event-ids'
import { labelCustomPayments } from '@/features/sales/utils/label-custom-payments'
import { buildLineCampaigns } from '@/features/sales/utils/line-campaigns'
import { surchargeForBase } from '@/features/sales/utils/payment-surcharge'
import { planOrderFulfillments } from '@/features/sales/utils/plan-order-fulfillments'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { reservationDeadline } from '@/features/sales/utils/reservation-deadline'
import { resolveOfflineMoment } from '@/features/sales/utils/resolve-offline-moment'
import { validatePosPayments } from '@/features/sales/utils/validate-pos-payments'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { computeAvailableQuantity } from '@/features/storefront/orders/data/get-available-quantity.data'
import { prisma } from '@/lib/prisma'

/**
 * Create Order Transaction
 *
 * The single way a sale is created, for both channels (point 12): the POS
 * (createPosOrderService) and the storefront (createStorefrontOrderService, a
 * RESERVED order without payments). Executes everything inside one Prisma
 * transaction and decides WHICH steps to run based on checkoutMode, delegating
 * each step to a focused data function.
 *
 * Channel differences are options, never a second implementation:
 * - who the order belongs to (createOrderData: cashier vs buyer/guest);
 * - initial fulfillment state and notes (createOrderFulfillmentsData);
 * - offline replays, payments and expired-lot confirmation only come from the POS.
 *
 * ─── Lines (the server never trusts the client's product) ──────────────────
 *
 * 0. resolveOrderLinesData — each line takes its variant's real productId; lines of
 *    deleted variants or non-ACTIVE products are rejected (offline: a warning,
 *    the goods already left).
 *
 * ─── Pricing (the server never trusts amounts from the screen) ─────────────
 *
 * 1–2. pricePosCartService — list + campaign price per line (store-scoped, campaigns
 *    evaluated now, or at the offline moment for queued sales) and totals from the
 *    store config. The cart preview the screen shows uses the same service.
 * 3. detectPriceChanges      — compares against what the cashier saw (PROMO_ENDED /
 *    PRICES_CHANGED); minimum order
 * 4. validatePosPayments + checkPaymentMethodsAllowed — coverage, cash change kept
 *    apart, enabled methods, each method's surcharge on what it covers (point 14).
 *    Offline replays record warnings instead of throwing. Storefront orders take
 *    the surcharge of the method the buyer chose (snapshot in selectedPaymentMethod).
 *    checkPayLaterAllowed (M17) — with "Envíos/retiros sin pago" off, no UNPAID
 *    sale and no reservation without a seña; PREORDER is always rejected.
 *
 * ─── Transaction steps (always run) ───────────────────────────────────────
 *
 * 5. createOrderData         — creates the Order record (lifecycleStatus=OPEN)
 * 6. createOrderFulfillmentsData — creates OrderFulfillment(s), returns fulfillmentMap
 * 7. createOrderItemsData    — creates OrderItems with price snapshots + fulfillmentId
 *
 * ─── Mode-specific steps ──────────────────────────────────────────────────
 *
 * Stock leaves from the fulfillment's branch (M3): a POS pickup at another
 * branch validates, reserves and deducts there; everything else uses branchId,
 * which stays the till that charged (payment methods, surcharges, shipping, reports).
 *
 * PAID
 *   addOrderPaymentData → deductOrderStockData (the single deduction path: what is
 *   sellable after other orders' reservations, held and expired lots; stock + lots;
 *   SALE_DEDUCT per item), recalculates paymentStatus, calls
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
 * UNPAID
 *   No stock touch, no payment. Order stays OPEN.
 *
 * ─── Cash registers (POS only, spec §4.9) ─────────────────────────────────
 *
 * resolvePaymentCashShift decides the shift the sale's payments belong to
 * (the cashier's open shift, "sin caja", or a rejection under REQUIRED; offline:
 * the shift the device queued, open or already closed). It runs for every POS
 * sale — also "Pagar después" and reservations in REQUIRED — and only for a
 * store inside the release flag. Offline payments are dated at the sale
 * (paidAt = the offline moment). A payment landing on an already closed shift
 * also writes a LATE_OFFLINE_SALE adjustment in the same transaction and
 * notifyCashEvent announces it after the commit.
 *
 * ─── After transaction ────────────────────────────────────────────────────
 *
 * A final findUnique outside the transaction fetches the committed state for
 * clean serialization (avoids returning Prisma internal transaction proxies).
 * An offline sale that arrived with warnings notifies the store
 * (ORDER_OFFLINE_WARNINGS, M7).
 *
 * ─── Concurrency ──────────────────────────────────────────────────────────
 *
 * - SET LOCAL lock_timeout = '10s' prevents indefinite waits on row locks.
 * - First the store row, FOR KEY SHARE: closing the store (deleteStoreService,
 *   forceCloseAbandonedStoresService) takes it FOR UPDATE, checks for open
 *   orders and then archives the branches. A sale already past this point
 *   makes the close wait and then see its order; a close already past it
 *   makes the sale wait here, holding nothing, and then read its branch
 *   archived. Inserting the order asks for the same lock anyway (its foreign
 *   key), only later.
 * - Then the branch rows, FOR KEY SHARE, not a plain SELECT — they have to
 *   contend with deleteBranchService/transferMainAndDeleteBranchService's
 *   FOR UPDATE on the same row, closing the race where a branch gets
 *   archived in the instant between those services' open-orders check and
 *   their deletedAt write (docs/account-store-branch-lifecycle.md §3.2).
 *   KEY SHARE and not SHARE (sales-bajo-sale-branch-locks.md): it waits for a
 *   close or a stock transfer (FOR UPDATE) all the same, but not for an edit
 *   of the branch or "Cambiar sucursal principal" (FOR NO KEY UPDATE); with
 *   SHARE that last one (store FOR UPDATE → branch update) against the order
 *   insert (branch held → store) could deadlock. An edit of the branch
 *   (shipping rates, pickup) no longer waits for a sale: the sale uses the
 *   values committed when it read them.
 * - A POS pickup at another branch (M3) locks both branches in that same
 *   query, sorted by id — the order a stock transfer between them, or closing
 *   one into the other, takes them in — and only then checks the pickup
 *   branch. It used to take the pickup branch last (the fulfillment's foreign
 *   key), after locking its stock rows: the opposite order. This is the branch
 *   step of the stock lock order (lockBranchesForStockData,
 *   sales-bajo-stock-lock-order.md): deductOrderStockData's own branch lock
 *   later doesn't wait.
 * - variantIds are sorted alphabetically before locking in addOrderPaymentData
 *   to prevent deadlocks on concurrent transactions touching the same variants.
 * - Cash registers (POS only, when the store uses them): after the branches and
 *   before the sale number, the shift FOR SHARE (resolvePaymentCashShift) — a
 *   leaf: closing a shift takes it NO KEY UPDATE and takes no branch, variant or
 *   stock lock after it, so no cycle; two sales of one shift don't wait for each
 *   other (SHARE with SHARE); a close waits for sales in flight and counts them,
 *   and a sale arriving after it sees the shift closed (cajas spec §4.0). The
 *   payments and the late adjustment point at the shift (foreign key KEY SHARE),
 *   which the SHARE already covers.
 * - saleNumber is taken INSIDE the transaction (M31, getNextSaleNumberData):
 *   an advisory lock per store makes concurrent sales of a store number
 *   themselves one at a time, from step 5 to commit. Locks are always taken
 *   in the same order (store row FOR KEY SHARE → branches FOR KEY SHARE →
 *   sale number → variants). Before, the
 *   number came from outside and a collision re-ran the whole sale,
 *   MercadoPago call included. The duplicates that can still happen
 *   (clientReferenceId, mpPaymentId) are told apart by withOrderReplayGuard.
 *
 * Called by: createPosOrderService, createStorefrontOrderService
 */
export async function createOrderTransaction({
  channel,
  actorUserId,
  orderInput,
  cashActor,
}: CreateOrderTransactionInput): Promise<PosOrderResult> {
  const { storeId, branchId, checkoutMode = 'PAID', payments = [] } = orderInput

  const moment = resolveOfflineMoment(orderInput.offlineQueuedAt)
  const context = await getPosOrderContextData(storeId, branchId)

  // Verify every MERCADOPAGO row against MP itself (audit point A) BEFORE the
  // transaction — it calls the network, and SET LOCAL lock_timeout inside the
  // transaction would otherwise race a slow MP response. Offline replays never
  // reject here: an unverifiable payment becomes a warning instead (point 5).
  const mpVerification = await verifyPosMpPaymentsService({ storeId, payments, offline: moment.offline })

  const committed = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`

    // The store first: a store close in progress makes the sale wait here,
    // holding nothing, and then it reads its branch archived (see Concurrency)
    await tx.$queryRaw(Prisma.sql`SELECT id FROM "stores" WHERE id = ${storeId} FOR KEY SHARE`)

    // FOR KEY SHARE (not a plain SELECT) so this participates in the same lock
    // protocol as deleteBranchService/transferMainAndDeleteBranchService's
    // FOR UPDATE on the same row — whichever transaction gets there first
    // makes the other wait instead of both reading a stale pre-commit state.
    // Without this, a sale could be created at a branch in the instant
    // between that service's open-orders check and its deletedAt write — a
    // plain SELECT never blocks on another transaction's row lock under
    // Postgres MVCC, so the two sides would just race past each other.
    // KEY SHARE, not SHARE: editing the branch or "Cambiar sucursal principal"
    // don't wait for the sale (sales-bajo-sale-branch-locks.md). A pickup at
    // another branch (M3) is locked in this same query, both sorted by id,
    // before any stock row — the order a transfer between them takes.
    const otherPickupBranchId =
      orderInput.pickupBranchId && orderInput.pickupBranchId !== branchId ? orderInput.pickupBranchId : null
    const branchIdsToLock = (otherPickupBranchId ? [branchId, otherPickupBranchId] : [branchId]).sort()
    const lockedBranches = await tx.$queryRaw<
      {
        id: string
        deletedAt: Date | null
        supportsDelivery: boolean
        supportsPickup: boolean
        deliveryFlatRate: Prisma.Decimal | null
        deliveryFreeAbove: Prisma.Decimal | null
      }[]
    >(Prisma.sql`
      SELECT id, deleted_at AS "deletedAt", supports_delivery AS "supportsDelivery", supports_pickup AS "supportsPickup",
             delivery_flat_rate AS "deliveryFlatRate", delivery_free_above AS "deliveryFreeAbove"
      FROM "branches"
      WHERE id IN (${Prisma.join(branchIdsToLock)}) AND store_id = ${storeId}
      ORDER BY id
      FOR KEY SHARE
    `)
    const branch = lockedBranches.find((locked) => locked.id === branchId) ?? null

    if (!branch || branch.deletedAt) {
      throw new Error(channel === 'STOREFRONT' ? GUEST_ORDER_ERROR_MESSAGES.BRANCH_NOT_FOUND : ORDER_ERROR_MESSAGES.NOT_FOUND)
    }

    // 0. Real product per line (point 12), and whether it's digital: the server
    // decides the fulfillments from Product.isDigital, never the screen
    // (sales-digital-delivery-plan.md, fase 2). An all-digital order is one
    // DIGITAL fulfillment; a mixed one adds it next to the pickup/delivery,
    // which then only covers the physical lines — so the branch checks below
    // only apply when there's something physical to pick up or ship.
    const resolvedLines = await resolveOrderLinesData(tx, storeId, orderInput.items)
    const plan = planOrderFulfillments({
      items: resolvedLines.items,
      requestedType: orderInput.fulfillmentType,
      useMixedFulfillment: orderInput.useMixedFulfillment,
    })
    // The storefront skips the pickup/delivery step for an all-digital cart;
    // with physical lines it has to come
    if (!plan.fulfillmentType && channel === 'STOREFRONT') {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_TYPE_REQUIRED)
    }
    const fulfillmentType = plan.fulfillmentType ?? 'PICKUP'
    const digitalOnly = fulfillmentType === 'DIGITAL'

    if (fulfillmentType === 'DELIVERY' && !branch.supportsDelivery) {
      throw new Error(ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
    }

    // "Retiro" is for orders picked up later. A POS PICKUP at its own branch is
    // the counter sale, which every branch can do (M25); a POS pickup at
    // another branch is checked by findPickupBranchData below.
    if (fulfillmentType === 'PICKUP' && channel === 'STOREFRONT' && !branch.supportsPickup) {
      throw new Error(ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
    }

    const warnings: OfflineSaleWarning[] = [...mpVerification.warnings]
    if (moment.tooOld && moment.queuedAt) {
      warnings.push({ code: 'QUEUED_TOO_OLD', queuedAt: moment.queuedAt.toISOString() })
    }
    if (moment.clockAheadAt) {
      warnings.push({ code: 'CLOCK_AHEAD', queuedAt: moment.clockAheadAt.toISOString() })
    }

    // Pickup at another branch (M3): the stock leaves from there and the sale
    // waits for the pickup. Checked only now, with the branch already locked
    // above: a close can't land between this check and the fulfillment.
    // Offline, a pickup branch archived (or no longer taking pickups)
    // meanwhile falls back to this branch: it was charged.
    let pickupBranchId: string | undefined
    if (fulfillmentType === 'PICKUP' && otherPickupBranchId) {
      pickupBranchId = (await findPickupBranchData(tx, otherPickupBranchId, storeId)) ?? undefined
      if (!pickupBranchId) {
        if (!moment.offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.PICKUP_BRANCH_INVALID)
        warnings.push({ code: 'PICKUP_BRANCH_UNAVAILABLE' })
      }
    }
    const stockBranchId = pickupBranchId ?? branchId

    // Only ACTIVE products and live variants are sold
    const { items } = plan
    const { unavailableProducts } = resolvedLines
    if (unavailableProducts.length > 0) {
      if (!moment.offline) {
        throw new PosOrderError(ORDER_ERROR_MESSAGES.PRODUCT_UNAVAILABLE, { product: unavailableProducts.join(', ') })
      }
      for (const productName of unavailableProducts) warnings.push({ code: 'PRODUCT_UNAVAILABLE', productName })
    }
    const productNames = await getProductNames(tx, storeId, items.map((i) => i.productId))

    // Digital lines (fase 2): one unit each — it's a download, not stock — and
    // an email to send the link to. Offline the sale was already charged, so
    // it's kept as it came, with a warning for the store
    if (plan.hasDigital) {
      const unitsByVariant = new Map<string, number>()
      for (const item of items) {
        if (item.isDigital) unitsByVariant.set(item.variantId, (unitsByVariant.get(item.variantId) ?? 0) + item.quantity)
      }
      const repeated = [...unitsByVariant]
        .filter(([, units]) => units > 1)
        .map(([variantId]) => productNames.get(items.find((item) => item.variantId === variantId)?.productId ?? '') ?? '')
      if (repeated.length > 0) {
        if (!moment.offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.DIGITAL_QUANTITY_MAX, { product: repeated.join(', ') })
        for (const productName of repeated) warnings.push({ code: 'DIGITAL_QUANTITY_ADJUSTED', productName })
      }
      if (!orderInput.customerEmail?.trim()) {
        if (!moment.offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.DIGITAL_EMAIL_REQUIRED)
        warnings.push({ code: 'DIGITAL_EMAIL_MISSING' })
      }
    }

    const resolvedInput = {
      ...orderInput,
      items,
      pickupBranchId,
      fulfillmentType,
      useMixedFulfillment: plan.useMixedFulfillment,
      // An all-digital order has nothing to pick up or ship
      ...(digitalOnly
        ? { deliveryAddress: undefined, deliveryNotes: undefined, pickupNotes: undefined, scheduledFor: undefined }
        : {}),
    }

    // 1–2. Price every line and compute totals — same service the cart preview uses
    const { lines: pricedLines, totals } = await pricePosCartService({
      storeId,
      items,
      fulfillmentType,
      branchFlatRate: branch.deliveryFlatRate != null ? Number(branch.deliveryFlatRate) : null,
      branchFreeAbove: branch.deliveryFreeAbove != null ? Number(branch.deliveryFreeAbove) : null,
      context,
      at: moment.at,
      // Offline, inside the replay window (M7 + M8): a campaign paused or ended
      // since only counts on the lines the till applied it to. Outside the
      // window (too old, clock ahead) the sale is priced now, like a normal one.
      offline:
        moment.offline && moment.queuedAt && !moment.tooOld
          ? { now: new Date(), honoredEventIdsByLine: items.map((item) => getExpectedSaleEventIds(item) ?? []) }
          : undefined,
      tx,
    })

    // 3. Did prices change since the cashier built the cart?
    const priceChanges = detectPriceChanges({
      lines: pricedLines.map((line, index) => ({
        key: String(index),
        productName: productNames.get(line.item.productId) ?? '',
        listPrice: line.listPrice,
        effectivePrice: line.effectivePrice,
        quantity: line.item.quantity,
        saleEventIds: line.saleEventIds,
        expectedUnitPrice: line.item.expectedUnitPrice,
        expectedSaleEventIds: getExpectedSaleEventIds(line.item),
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

    // Online orders only, same base as the minimum (products after discounts):
    // in the shop the cashier has the customer in front of them, so the POS
    // never blocks on it (sales-bajo-checkout-unused-settings.md, M2/M4)
    if (channel === 'STOREFRONT' && totals.aboveMaximum && context.settings.maximumOrderAmount != null) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.ABOVE_MAXIMUM, { maximum: context.settings.maximumOrderAmount })
    }

    // 4. Payments: coverage, cash change, enabled methods; each method's surcharge
    //    on what it covers (point 14)
    const paymentResult = validatePosPayments({
      checkoutMode,
      total: totals.total,
      payments,
      offline: moment.offline,
      surcharges: context.surcharges,
    })
    warnings.push(...paymentResult.warnings)

    // Attach what verifyPosMpPaymentsService confirmed to each MERCADOPAGO row
    // so addOrderPaymentData persists it (point B). A row that reached here
    // unverified only did so offline (point 5) — its mpPaymentId is dropped
    // instead of stored: it may already belong to a real payment (the unique
    // index would reject it) or simply never have been real to begin with.
    paymentResult.payments = paymentResult.payments.map((p) => {
      if (!p.mpPaymentId) return p
      const verified = mpVerification.verifiedById.get(p.mpPaymentId)
      return verified ? { ...p, ...verified } : { ...p, mpPaymentId: undefined }
    })
    // Each custom "Otro" payment keeps which one it was and its name
    // (sales-bajo-custom-method-surcharge.md)
    paymentResult.payments = labelCustomPayments(paymentResult.payments, context.branchMethods)

    if (
      moment.offline &&
      orderInput.expectedSurchargeTotal !== undefined &&
      Math.abs(orderInput.expectedSurchargeTotal - paymentResult.surchargeTotal) >= 0.005
    ) {
      warnings.push({ code: 'SURCHARGE_DIFFERENCE', expected: orderInput.expectedSurchargeTotal, charged: paymentResult.surchargeTotal })
    }

    // Storefront: the chosen method's surcharge on the whole sale, until it gets
    // paid — a payment with another method recalculates it (point 14, decision 3)
    const selectedPaymentMethod =
      channel === 'STOREFRONT' && orderInput.storefrontPaymentMethodId
        ? await findStorefrontPaymentMethodData(tx, orderInput.storefrontPaymentMethodId, branchId)
        : null
    if (channel === 'STOREFRONT' && orderInput.storefrontPaymentMethodId && !selectedPaymentMethod) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED, { method: '' })
    }
    const surchargeTotal = selectedPaymentMethod
      ? surchargeForBase(totals.total, { type: selectedPaymentMethod.surchargeType, value: selectedPaymentMethod.surchargeValue })
      : paymentResult.surchargeTotal
    // The buyer confirmed a total with the surcharge they saw: if the method's
    // surcharge changed since, nothing is saved and they review it again (M22)
    if (
      selectedPaymentMethod &&
      orderInput.expectedSurchargeTotal !== undefined &&
      Math.abs(orderInput.expectedSurchargeTotal - surchargeTotal) >= 0.005
    ) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.SURCHARGE_CHANGED)
    }

    const offendingMethod = checkPaymentMethodsAllowed({
      payments: paymentResult.payments,
      branchMethods: context.branchMethods,
      fiadoEnabled: context.settings.fiadoEnabled,
      multiplePaymentsEnabled: context.settings.multiplePaymentsEnabled,
      // A sale queued before the POS sent the custom method's key (decision 5)
      allowUnkeyedOther: moment.offline,
    })
    if (offendingMethod) {
      if (!moment.offline) {
        if (offendingMethod === 'MULTIPLE') throw new PosOrderError(ORDER_ERROR_MESSAGES.MULTIPLE_PAYMENTS_NOT_ENABLED)
        throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED, { method: offendingMethod })
      }
      warnings.push({ code: 'METHOD_NOT_ENABLED', method: offendingMethod })
    }

    // "Pagar después" and "Reservas" off (M17): POS-only screen rules — the
    // storefront always creates RESERVED with no seña by design (its own
    // expiry handles that, block 3), not a cashier choosing a mode, so it
    // never goes through this check (bug found 2026-11-03: without this
    // channel guard, either setting turned off broke every storefront order).
    if (channel === 'POS') {
      const payLaterViolation = checkPayLaterAllowed({
        checkoutMode,
        payments: paymentResult.payments,
        payLaterEnabled: context.settings.payLaterEnabled,
        reservationsEnabled: context.settings.reservationsEnabled,
      })
      if (payLaterViolation === 'PREORDER') throw new PosOrderError(ORDER_ERROR_MESSAGES.PREORDER_NOT_AVAILABLE)
      // "Reservas" off rejects always, even offline: it must not have a way around it
      if (payLaterViolation === 'RESERVED_DISABLED') throw new PosOrderError(ORDER_ERROR_MESSAGES.RESERVATIONS_NOT_ENABLED)
      if (payLaterViolation === 'UNPAID') {
        if (!moment.offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAY_LATER_NOT_ENABLED)
        warnings.push({ code: 'PAY_LATER_NOT_ENABLED' })
      }
      if (payLaterViolation === 'RESERVED_WITHOUT_DEPOSIT') {
        if (!moment.offline) throw new PosOrderError(ORDER_ERROR_MESSAGES.RESERVATION_DEPOSIT_REQUIRED)
        warnings.push({ code: 'RESERVATION_WITHOUT_DEPOSIT' })
      }
    }

    // The order's money columns are Decimal(10, 2): a bigger total used to
    // reach Postgres as a numeric overflow, a technical error. Rejected here
    // with a clear message instead, before anything is written — offline too,
    // since the database could not hold it either (sales-bajo-order-limits.md)
    if (Math.max(totals.subtotal, totals.total + surchargeTotal) > ORDER_MAX_TOTAL) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.TOTAL_TOO_LARGE)
    }

    // Cash registers (spec §4.9): which shift the payments belong to. After the
    // branches and before the sale number (lock order, spec §4.0). A store outside
    // the release flag never reads cash settings — no extra query for real stores.
    let cashShift: ResolvePaymentCashShiftResult = { shiftId: null, shiftStatus: null, warnings: [] }
    if (channel === 'POS' && cashActor && actorUserId && isCashRegistersAvailable(storeId)) {
      const cashSettings = await getStoreCashSettingsData(tx, storeId)
      cashShift = await resolvePaymentCashShift({
        tx,
        storeId,
        actorUserId,
        actor: cashActor,
        settings: cashSettings,
        channel: 'POS',
        hasCash: paymentResult.payments.some((p) => p.method === 'CASH'),
        branchId,
        ...(moment.offline
          ? {
              offline: {
                expectedShiftId: orderInput.cashShiftId ?? null,
                expectedShiftClientReferenceId: orderInput.cashShiftClientReferenceId ?? null,
              },
            }
          : { expectedShiftId: orderInput.cashShiftId }),
      })
      warnings.push(...cashShift.warnings)
    }
    // Same shift for every payment of the sale; offline, dated at the sale
    const paymentCashFields = {
      cashShiftId: cashShift.shiftId,
      paidAt: moment.offline ? moment.placedAt : undefined,
    }

    // 5. Create the Order record. The number is taken here, inside the
    // transaction (M31): as late as possible, since its lock is held until
    // commit, and before any variant lock (step 8), so sales never deadlock
    const saleNumber = await getNextSaleNumberData(tx, storeId)
    const createdOrder = await createOrderData({
      tx,
      actor: { channel, actorUserId },
      orderInput: resolvedInput,
      saleNumber,
      subtotal: new Prisma.Decimal(totals.subtotal),
      discountTotal: new Prisma.Decimal(totals.discountTotal),
      taxTotal: new Prisma.Decimal(totals.taxTotal),
      shippingTotal: new Prisma.Decimal(totals.shippingTotal),
      surchargeTotal: new Prisma.Decimal(surchargeTotal),
      total: new Prisma.Decimal(totals.total).add(surchargeTotal),
      // The offline moment only inside the replay window (M7) — never an arbitrary old date
      placedAt: moment.placedAt,
      selectedPaymentMethod,
    })

    // 6. Create fulfillment(s)
    const fulfillmentMap = await createOrderFulfillmentsData({
      tx,
      orderId: createdOrder.id,
      channel,
      orderInput: resolvedInput,
    })

    // 7. Create items with snapshots — createOrderItemsData returns the
    // created rows in the same order as `lines` (see its own comment for
    // why this is safe), so the CREATED event can correlate each cart line's
    // campaign with its OrderItem.id.
    const createdOrderItems = await createOrderItemsData({
      tx,
      orderId: createdOrder.id,
      storeId,
      lines: pricedLines,
      fulfillmentMap,
      taxRate: context.taxRate,
    })

    // 8. Mode-specific logic ─────────────────────────────────────────────────

    if (checkoutMode === 'PAID') {
      // addOrderPaymentData deducts stock + lots (deductOrderStockData), recalculates
      // and completes the lifecycle. Offline sales charged short still deduct
      // stock: the goods already left.
      const stockWarnings = await addOrderPaymentData({
        tx,
        orderId: createdOrder.id,
        payments: paymentResult.payments,
        createdByUserId: actorUserId,
        forceInventoryDeduction: moment.offline,
        // The goods already left (M6): missing stock is noted, never rejected
        offlineReplay: moment.offline,
        askBeforeExpired: !moment.offline,
        confirmExpiredVariantIds: orderInput.confirmExpiredVariantIds,
        ...paymentCashFields,
      })
      for (const warning of stockWarnings) {
        if (warning.code === 'STOCK_SHORT' || warning.code === 'RESERVATIONS_UNCOVERED') warnings.push(warning)
      }
    }

    if (checkoutMode === 'RESERVED') {
      // Validate availability and reserve stock (soft hold, no deduction).
      // Sorted by variantId before locking (validateVariantAvailabilityData
      // takes a FOR UPDATE row lock) to avoid deadlocking against another
      // transaction that locks the same two variants in the opposite order.
      // Summed per variant first (M1): the reservation below holds the sum,
      // so validating line by line let [{v,3},{v,3}] reserve 6 of 5.
      const quantityByVariant = new Map<string, number>()
      for (const item of items) {
        if (item.variantId) quantityByVariant.set(item.variantId, (quantityByVariant.get(item.variantId) ?? 0) + item.quantity)
      }
      // Offline (M6): the seña was taken at the counter, so it holds what the
      // branch has and notes the rest instead of rejecting the sale.
      const heldByVariant = new Map<string, number>()
      for (const [variantId, quantity] of [...quantityByVariant].sort(([a], [b]) => a.localeCompare(b))) {
        if (!moment.offline) {
          await validateVariantAvailabilityData(variantId, quantity, stockBranchId, tx)
          continue
        }
        const available = await computeAvailableQuantity(variantId, stockBranchId, tx)
        const held = Math.min(quantity, available)
        heldByVariant.set(variantId, held)
        if (held < quantity) {
          const productId = items.find((item) => item.variantId === variantId)?.productId
          warnings.push({ code: 'STOCK_SHORT', productName: (productId && productNames.get(productId)) || '', quantity: quantity - held })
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
        branchId: stockBranchId,
        // Online orders hold stock for a while (block 3); a POS seña never expires
        expiresAt: channel === 'STOREFRONT' ? reservationDeadline(selectedPaymentMethod?.method, context.settings) : null,
        quantityByVariant: moment.offline ? heldByVariant : undefined,
      })

      // Optional seña payment (partial) — creates PARTIALLY_PAID, no stock deduction yet
      if (paymentResult.payments.length > 0) {
        await addOrderPaymentData({
          tx,
          orderId: createdOrder.id,
          payments: paymentResult.payments,
          createdByUserId: actorUserId,
          ...paymentCashFields,
        })
      }
    }

    if (checkoutMode === 'PREORDER') {
      // No stock check — stock doesn't exist yet. Payment captured without inventory deduction.
      if (paymentResult.payments.length > 0) {
        await addOrderPaymentData({
          tx,
          orderId: createdOrder.id,
          payments: paymentResult.payments,
          createdByUserId: actorUserId,
          skipInventoryDeduction: true,
          ...paymentCashFields,
        })
      }
    }

    // UNPAID: order stays open, no payment, no stock touch

    // An offline sale whose shift already closed: the shift is never rewritten
    // (requirements §7), so what it collected goes in as an adjustment (+ per
    // method, one group per sale). The shift is already held FOR SHARE.
    let lateAdjustmentShiftId: string | null = null
    if (
      cashShift.shiftStatus === 'CLOSED' &&
      cashShift.shiftId &&
      checkoutMode !== 'UNPAID' &&
      paymentResult.payments.length > 0
    ) {
      await createCashShiftAdjustmentsData(tx, {
        shiftId: cashShift.shiftId,
        groupId: crypto.randomUUID(),
        kind: 'LATE_OFFLINE_SALE',
        rows: sumPaymentsByMethod(paymentResult.payments),
        orderId: createdOrder.id,
        actorUserId,
      })
      lateAdjustmentShiftId = cashShift.shiftId
    }

    // 9. Audit event
    await tx.orderEvent.create({
      data: createOrderEventData(createdOrder.id, actorUserId, {
        eventType: 'CREATED',
        metadata: {
          channel,
          itemCount: items.length,
          total: totals.total + surchargeTotal,
          branchId,
          lineCampaigns: buildLineCampaigns(createdOrderItems.map((orderItem, index) => ({ orderItemId: orderItem.id, ...pricedLines[index] }))),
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

    return {
      createdOrder,
      offlineWarnings: moment.offline ? warnings : [],
      hasDigital: plan.hasDigital,
      lateAdjustmentShiftId,
    }
  }, STOCK_TRANSACTION_OPTIONS)
  const order = committed.createdOrder

  // A sale charged in full released its digital products in the transaction
  // (recalculateOrderPaymentStatus): the buyer gets the links now (fase 3)
  if (committed.hasDigital) await sendDigitalDownloadEmailService(order.id)

  // A payment landed on a closed shift: announced after the commit (spec §4.9, §4.13)
  if (committed.lateAdjustmentShiftId) {
    notifyCashEvent({
      kind: 'LATE_ADJUSTMENT',
      storeId,
      actorUserId,
      shiftId: committed.lateAdjustmentShiftId,
      adjustmentKind: 'LATE_OFFLINE_SALE',
      orderId: order.id,
    })
  }

  // An offline sale that arrived with differences: the owner hears about it (M7).
  // Only on the run that created it — a retry finds the order and never gets here.
  if (committed.offlineWarnings.length > 0) {
    fireNotification({
      storeId,
      type: 'ORDER_OFFLINE_WARNINGS',
      payload: { orderId: order.id, orderNumber: String(order.saleNumber), count: committed.offlineWarnings.length },
      permission: 'can_update_orders',
      excludeUserId: actorUserId ?? undefined,
    })
  }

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
    replayed: false,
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
