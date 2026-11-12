'use server'

import { Prisma } from '@prisma/client'

import { createCashShiftAdjustmentsData } from '@/features/cash-registers/data/create-cash-shift-adjustments.data'
import { lockShiftForPaymentChange } from '@/features/cash-registers/services/lock-shift-for-payment-change.service'
import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service'
import { buildPaymentMethodChangeRows } from '@/features/cash-registers/utils/build-shift-adjustment-rows'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { fireLog } from '@/features/global/utils/fire-log'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { snapshotPaymentAliasData } from '@/features/sales/data/snapshot-payment-alias.data'
import { sendDigitalDownloadEmailService } from '@/features/sales/services/send-digital-download-email.service'
import type { ChangeOrderPaymentMethodResult, ChangeOrderPaymentMethodServiceInput } from '@/features/sales/types/order-management.types'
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
 *
 * Cash registers (§4.9, R6): a payment of a shift takes the shift `FOR SHARE`
 * after the order lock and before anything is written. Of an open shift: only
 * its cashier, the owner or a supervisor; of a closed one: only the owner or a
 * supervisor, with a `reason`, and two PAYMENT_METHOD_CHANGED adjustments
 * (−old method, +new method, one `groupId`) are written in the same
 * transaction and announced after the commit (`LATE_ADJUSTMENT`). The new
 * payment inherits the old one's shift and `paidAt`.
 */
export async function changeOrderPaymentMethodService(
  userId: string,
  storeId: string,
  input: ChangeOrderPaymentMethodServiceInput
): Promise<ChangeOrderPaymentMethodResult> {
  const { orderId, paymentId, newMethod, newCustomKey, reason, cashActor } = input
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
  let lateAdjustmentShiftId: string | null = null

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw(Prisma.sql`SELECT 1 FROM orders WHERE id = ${orderId} FOR UPDATE`)

    const payment = await tx.orderPayment.findUnique({
      where: { id: paymentId },
      select: {
        id: true, status: true, method: true, customKey: true, methodLabel: true, amount: true, surchargeAmount: true, currency: true, paidAt: true, metadata: true, orderId: true,
        mpPaymentId: true, mpExternalReference: true, mpPreferenceId: true, cashShiftId: true,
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

    // R6: the payment's shift, after the order and before the first write
    const shift = await lockShiftForPaymentChange({ tx, cashShiftId: payment.cashShiftId, actorUserId: userId, actor: cashActor, reason })

    await tx.orderPayment.update({
      where: { id: paymentId },
      data: { status: 'CANCELLED' },
    })

    // Same amount and moment; the cash "tendered / change" no longer applies,
    // a transaction reference typed by the cashier does
    const reference = (payment.metadata as Record<string, unknown> | null)?.reference
    const newPayment = await tx.orderPayment.create({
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
        // The new row stays in the same shift ("sin caja" stays so)
        ...(payment.cashShiftId ? { cashShiftId: payment.cashShiftId } : {}),
        ...(typeof reference === 'string' ? { metadata: { reference } } : {}),
      },
      select: { id: true },
    })

    if (shift?.closed) {
      await createCashShiftAdjustmentsData(tx, {
        shiftId: shift.shiftId,
        groupId: crypto.randomUUID(),
        kind: 'PAYMENT_METHOD_CHANGED',
        rows: buildPaymentMethodChangeRows(
          { ...payment, amount: payment.amount.toNumber() },
          { method: newMethod, customKey: newCustomKey, methodLabel: newLabel }
        ),
        orderId,
        orderPaymentId: newPayment.id,
        actorUserId: userId,
        reason,
      })
      lateAdjustmentShiftId = shift.shiftId
    }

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

  // The payment was in a closed shift: announced after the commit (spec §4.9, §4.13)
  const adjustedShiftId: string | null = lateAdjustmentShiftId
  if (adjustedShiftId) {
    notifyCashEvent({
      kind: 'LATE_ADJUSTMENT',
      storeId: order.storeId,
      actorUserId: userId,
      shiftId: adjustedShiftId,
      adjustmentKind: 'PAYMENT_METHOD_CHANGED',
      orderId,
    })
  }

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
