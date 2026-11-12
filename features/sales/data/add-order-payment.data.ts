import { Prisma } from '@prisma/client'

import { POS_PAYMENT_CURRENCY, TERMINAL_PAYMENT_STATUSES } from '@/features/sales/constants/pos-order'
import { deductOrderStockData } from '@/features/sales/data/deduct-order-stock.data'
import { hasSaleDeductionData } from '@/features/sales/data/has-sale-deduction.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import type { AddOrderPaymentDataInput } from '@/features/sales/types/order-creation.types'
import type { StockWarning } from '@/features/sales/types/order-stock.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'

const { Decimal } = Prisma

/**
 * Add Order Payment (data layer)
 *
 * Creates CAPTURED OrderPayment(s) for an OPEN order, recalculates payment status,
 * and if the order becomes fully paid, deducts stock and lots (deductOrderStockData,
 * the single deduction path) + completes lifecycle. Returns the stock notes
 * the deduction left (none when it didn't deduct).
 *
 * Must be called inside a prisma.$transaction.
 * Sorts variantIds alphabetically before locking to prevent deadlocks.
 */
export async function addOrderPaymentData(input: AddOrderPaymentDataInput): Promise<StockWarning[]> {
  const {
    tx,
    orderId,
    payments,
    createdByUserId,
    skipInventoryDeduction = false,
    forceInventoryDeduction = false,
    offlineReplay = false,
    askBeforeExpired = false,
    confirmExpiredVariantIds = [],
    skipEvent = false,
    cashShiftId = null,
    paidAt,
  } = input

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      lifecycleStatus: true,
      paymentStatus: true,
      paidTotal: true,
    },
  })

  if (!order) throw new Error(`Order not found: ${orderId}`)
  // QUOTE orders (presupuestos, no longer created) are not payable: paying one
  // deducted stock yet left it QUOTE forever, since only OPEN orders complete (M5)
  if (order.lifecycleStatus !== 'OPEN') {
    throw new Error(`Cannot add payment to order with lifecycleStatus=${order.lifecycleStatus}`)
  }

  const previousPaymentStatus = order.paymentStatus
  let stockWarnings: StockWarning[] = []

  // Create each payment as CAPTURED
  for (const p of payments) {
    await tx.orderPayment.create({
      data: {
        orderId,
        method: p.method,
        // Which custom "Otro" method, and its name when charged
        ...(p.method === 'OTHER' && p.customKey ? { customKey: p.customKey, methodLabel: p.methodLabel ?? null } : {}),
        status: 'CAPTURED',
        amount: new Decimal(p.amount),
        surchargeAmount: new Decimal(p.surchargeAmount ?? 0),
        currency: POS_PAYMENT_CURRENCY,
        // An offline replay is dated at the sale (cash registers §4.9), so each payment counts in its day
        paidAt: paidAt ?? new Date(),
        // The collector's shift; null = "sin caja"
        ...(cashShiftId ? { cashShiftId } : {}),
        // provider is set for every MERCADOPAGO row — even an alias transfer
        // confirmed without a number (decision Q1.a) — so the detail always
        // shows "Mercado Pago"; the mpStatus fields below only land once
        // verifyPosMpPaymentsService actually confirmed the payment.
        ...(p.method === 'MERCADOPAGO' ? { provider: 'MERCADOPAGO' } : {}),
        ...(p.mpPaymentId
          ? {
              mpPaymentId: p.mpPaymentId,
              ...(p.mpStatus ? { mpStatus: p.mpStatus } : {}),
              ...(p.mpStatusDetail ? { mpStatusDetail: p.mpStatusDetail } : {}),
              ...(p.mpExternalReference ? { mpExternalReference: p.mpExternalReference } : {}),
              ...(p.mpPreferenceId ? { mpPreferenceId: p.mpPreferenceId } : {}),
            }
          : {}),
        ...(p.metadata ? { metadata: p.metadata as Prisma.InputJsonObject } : {}),
      },
    })
  }

  const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)

  // If payment status became terminal, deduct inventory (skip for pre-orders).
  // forceInventoryDeduction covers offline sales charged short at the counter: the
  // goods already left, so stock is deducted even though the order is not fully paid.
  const isTerminal = TERMINAL_PAYMENT_STATUSES.includes(newPaymentStatus as typeof TERMINAL_PAYMENT_STATUSES[number])
  if (!skipInventoryDeduction && (isTerminal || forceInventoryDeduction)) {
    // Single deduction path for stock + lots (point 11). Skipped when this order
    // already deducted stock (an offline sale charged short, now receiving the
    // missing payment) so stock is never deducted twice.
    if (!(await hasSaleDeductionData(tx, orderId))) {
      stockWarnings = await deductOrderStockData({
        tx,
        orderId,
        createdByUserId,
        askBeforeExpired,
        confirmExpiredVariantIds,
        offlineReplay,
      })
    }

    // Stock is now confirmed — advance any AWAITING_STOCK fulfillments to PENDING
    // so the store can proceed with preparation/dispatch.
    await tx.orderFulfillment.updateMany({
      where: { orderId, status: 'AWAITING_STOCK' },
      data: { status: 'PENDING' },
    })
  }

  await maybeCompleteOrderLifecycle(tx, orderId)

  if (!skipEvent) {
    // What the order had charged before and after, as recalculateOrderPaymentStatus left it
    const after = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { paidTotal: true } })
    const eventData = createOrderEventData(orderId, createdByUserId, {
      eventType: 'PAYMENT_UPDATED',
      from: { paymentStatus: previousPaymentStatus, paidTotal: order.paidTotal.toNumber() },
      to: { paymentStatus: newPaymentStatus, paidTotal: after.paidTotal.toNumber() },
    })
    await tx.orderEvent.create({ data: eventData })
  }

  return stockWarnings
}
