'use server'

import { Prisma } from '@prisma/client'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { fireLog } from '@/features/global/utils/fire-log'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { snapshotPaymentAliasData } from '@/features/sales/data/snapshot-payment-alias.data'
import { sendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service'
import type { ChangeOrderPaymentMethodInput, ChangeOrderPaymentMethodResult } from '@/features/sales/types/order-management.types'
import { checkPaymentMethodsAllowed } from '@/features/sales/utils/check-payment-methods-allowed'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { labelCustomPayments } from '@/features/sales/utils/label-custom-payments'
import { isProviderBackedMpPayment } from '@/features/sales/utils/mp-payment-kind'
import { paymentMethodKey } from '@/features/sales/utils/payment-method-key'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

/**
 * Change Order Payment Method Service
 *
 * Fixes how an existing payment was charged ("it was card, not cash"): cancels
 * the CAPTURED payment and re-creates it with the new method and the same
 * amount, atomically. A single PAYMENT_METHOD_CHANGED event goes to the
 * timeline (who and when).
 *
 * It is not a new charge (point 13): it never goes through addOrderPaymentData,
 * so it works on COMPLETED sales — almost every POS sale — and never touches
 * stock or the order's lifecycle. The new method follows the POS rule
 * (checkPaymentMethodsAllowed): enabled at the branch, fiado only when on.
 *
 * The order is looked up in the store the action already checked access to
 * (with "can_update_orders") — employees with that permission can change it too.
 */
export async function changeOrderPaymentMethodService(
  userId: string,
  storeId: string,
  input: ChangeOrderPaymentMethodInput
): Promise<ChangeOrderPaymentMethodResult> {
  const { orderId, paymentId, newMethod, newCustomKey } = input
  // A custom "Otro" method is told apart by its key (sales-bajo-custom-method-surcharge.md)
  const newKey = paymentMethodKey({ method: newMethod, customKey: newCustomKey })

  const order = await prisma.order.findFirst({
    where: { id: orderId, storeId },
    select: { id: true, storeId: true, branchId: true },
  })

  if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

  const context = await getPosOrderContextData(storeId, order.branchId)
  const offendingMethod = checkPaymentMethodsAllowed({
    payments: [{ method: newMethod, customKey: newCustomKey }],
    branchMethods: context.branchMethods,
    fiadoEnabled: context.settings.fiadoEnabled,
    multiplePaymentsEnabled: true,
  })
  if (offendingMethod) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED, { method: offendingMethod })
  const newLabel = newCustomKey
    ? labelCustomPayments([{ customKey: newCustomKey }], context.branchMethods)[0].methodLabel ?? null
    : null

  let finalPaymentStatus: string

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw(Prisma.sql`SELECT 1 FROM orders WHERE id = ${orderId} FOR UPDATE`)

    const payment = await tx.orderPayment.findUnique({
      where: { id: paymentId },
      select: {
        id: true, status: true, method: true, customKey: true, methodLabel: true, amount: true, surchargeAmount: true, currency: true, paidAt: true, metadata: true, orderId: true,
        mpPaymentId: true, mpExternalReference: true, mpPreferenceId: true,
      },
    })

    if (!payment) throw new Error(`Payment not found: ${paymentId}`)
    if (payment.orderId !== orderId) throw new Error(`Payment ${paymentId} does not belong to order ${orderId}`)
    if (payment.status !== 'CAPTURED') throw new Error(`Only CAPTURED payments can have their method changed. Current status: ${payment.status}`)
    // A real Mercado Pago payment goes back through a refund; one typed in by
    // hand can be fixed like any other (sales-bajo-mp-payment-change.md)
    if (isProviderBackedMpPayment(payment)) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_NOT_CHANGEABLE)

    const orderRecord = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { lifecycleStatus: true, paymentStatus: true, paidTotal: true },
    })

    if (orderRecord.lifecycleStatus === 'CANCELLED') {
      throw new Error(`Cannot change payment method on a CANCELLED order`)
    }

    // Same method — for two custom "Otro" methods, the same key
    if (paymentMethodKey(payment) === newKey) {
      finalPaymentStatus = orderRecord.paymentStatus
      return
    }

    await tx.orderPayment.update({
      where: { id: paymentId },
      data: { status: 'CANCELLED' },
    })

    // Same amount and moment; the cash "tendered / change" no longer applies,
    // a transaction reference typed by the cashier does
    const reference = (payment.metadata as Record<string, unknown> | null)?.reference
    await tx.orderPayment.create({
      data: {
        orderId,
        method: newMethod,
        ...(newCustomKey ? { customKey: newCustomKey, methodLabel: newLabel } : {}),
        // Every Mercado Pago row shows "via Mercado Pago", like addOrderPaymentData
        ...(newMethod === 'MERCADOPAGO' ? { provider: 'MERCADOPAGO' as const } : {}),
        status: 'CAPTURED',
        amount: payment.amount,
        // What was really charged doesn't change, surcharge included (point 14, decision 4)
        surchargeAmount: payment.surchargeAmount,
        currency: payment.currency,
        paidAt: payment.paidAt ?? new Date(),
        ...(typeof reference === 'string' ? { metadata: { reference } } : {}),
      },
    })

    const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)
    finalPaymentStatus = newPaymentStatus
    // Same amount moved to another method: before and after normally match
    const after = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { paidTotal: true } })

    const eventData = createOrderEventData(orderId, userId, {
      eventType: 'PAYMENT_METHOD_CHANGED',
      from: { method: payment.method, label: payment.methodLabel, paymentStatus: orderRecord.paymentStatus, paidTotal: orderRecord.paidTotal.toNumber() },
      to: { method: newMethod, label: newLabel, paymentStatus: newPaymentStatus, paidTotal: after.paidTotal.toNumber() },
    })
    await tx.orderEvent.create({ data: eventData })
  }, STOCK_TRANSACTION_OPTIONS)

  // Landing on PAID released the order's digital products (fase 3)
  if (finalPaymentStatus! === 'PAID') await sendDigitalDownloadEmailService(orderId)

  // The new row is a transfer or a Mercado Pago charged by hand: keep where it was paid (M30)
  try {
    await snapshotPaymentAliasData(orderId)
  } catch (e) {
    console.error('[changeOrderPaymentMethodService] Alias snapshot error:', e)
  }

  fireLog({
    userId,
    storeId: order.storeId,
    action: ACTIVITY_ACTIONS.ORDER_UPDATED,
    entityType: ENTITY_TYPES.ORDER,
    entityId: orderId,
    details: `Payment method changed to ${newMethod}`,
    detail: { key: 'paymentMethodChanged', params: { method: String(newMethod) } },
  })

  return { orderId, paymentStatus: finalPaymentStatus! }
}
