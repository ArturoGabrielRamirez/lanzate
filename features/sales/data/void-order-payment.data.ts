import { Prisma } from '@prisma/client'

import { createCashShiftAdjustmentsData } from '@/features/cash-registers/data/create-cash-shift-adjustments.data'
import { lockShiftForPaymentChange } from '@/features/cash-registers/services/lock-shift-for-payment-change.service'
import { buildPaymentVoidRows } from '@/features/cash-registers/utils/build-shift-adjustment-rows'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { refreshOrderSurchargeData } from '@/features/sales/data/refresh-order-surcharge.data'
import { sumSucceededOrderRefundsData } from '@/features/sales/data/sum-succeeded-order-refunds.data'
import type { VoidOrderPaymentDataInput, VoidOrderPaymentDataResult } from '@/features/sales/types/order-creation.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { isProviderBackedMpPayment } from '@/features/sales/utils/mp-payment-kind'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'

/**
 * Void Order Payment (data layer)
 *
 * Sets an existing CAPTURED payment to CANCELLED, recalculates the order's
 * payment status, and creates a PAYMENT_UPDATED audit event.
 *
 * Does NOT reverse inventory — assumes items were already prepared or delivered.
 * Must be called inside a prisma.$transaction.
 *
 * The order is locked first (M4), like charging, cancelling, refunding and
 * handing over: a void racing a payment or a handover is serialized instead of
 * both reading a stale snapshot. A refund already given back must stay covered
 * by what's still charged (refunds belong to the order, not to a payment, M20),
 * so voiding the payment it came out of is rejected if that would give the
 * money back twice.
 *
 * Cash registers (§4.9, R6): a payment that belongs to a shift takes the shift
 * `FOR SHARE` right after the order lock and the checks, before anything is
 * written. Of an open shift: only its cashier, the owner or a supervisor; of a
 * closed one: only the owner or a supervisor, with a `reason`, and a
 * PAYMENT_VOIDED adjustment (−amount) is written in the same transaction
 * (`lateAdjustmentShiftId` tells the caller to announce it after the commit).
 */
export async function voidOrderPaymentData(
  input: VoidOrderPaymentDataInput
): Promise<VoidOrderPaymentDataResult> {
  const { tx, orderId, paymentId, actorUserId, cashActor, reason } = input

  await lockOrderForUpdateData(tx, orderId)

  const payment = await tx.orderPayment.findUnique({
    where: { id: paymentId },
    select: {
      id: true, status: true, method: true, customKey: true, methodLabel: true, amount: true, orderId: true, cashShiftId: true,
      mpPaymentId: true, mpExternalReference: true, mpPreferenceId: true,
    },
  })

  if (!payment) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
  if (payment.orderId !== orderId) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
  if (payment.status !== 'CAPTURED') throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_ALREADY_VOIDED)
  // Only a real Mercado Pago payment: one typed in by hand voids like a transfer
  if (isProviderBackedMpPayment(payment)) throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_NOT_VOIDABLE)

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { lifecycleStatus: true, paymentStatus: true, paidTotal: true },
  })

  if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
  if (order.lifecycleStatus === 'CANCELLED' || order.lifecycleStatus === 'COMPLETED') {
    throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_VOID_ORDER_CLOSED)
  }

  // What's left captured without this payment must still cover what was
  // already refunded — refunds are checked against payments, not paidTotal,
  // so this doesn't depend on paidTotal being up to date
  const otherCaptured = await tx.orderPayment.aggregate({
    where: { orderId, status: 'CAPTURED', id: { not: paymentId } },
    _sum: { amount: true },
  })
  const remainingPaid = otherCaptured._sum.amount ?? new Prisma.Decimal(0)
  const refunded = await sumSucceededOrderRefundsData(tx, orderId, { includePending: true })
  if (remainingPaid.lessThan(refunded)) {
    throw new PosOrderError(ORDER_ERROR_MESSAGES.PAYMENT_VOID_REFUNDED, { amount: refunded.toNumber() })
  }

  const previousPaymentStatus = order.paymentStatus

  // R6: the payment's shift, after the order and before the first write
  const shift = await lockShiftForPaymentChange({ tx, cashShiftId: payment.cashShiftId, actorUserId, actor: cashActor, reason })

  await tx.orderPayment.update({
    where: { id: paymentId },
    data: { status: 'CANCELLED' },
  })

  if (shift?.closed) {
    await createCashShiftAdjustmentsData(tx, {
      shiftId: shift.shiftId,
      groupId: crypto.randomUUID(),
      kind: 'PAYMENT_VOIDED',
      rows: buildPaymentVoidRows({ ...payment, amount: payment.amount.toNumber() }),
      orderId,
      orderPaymentId: paymentId,
      actorUserId,
      reason,
    })
  }

  // The voided payment's surcharge leaves the order total (point 14)
  await refreshOrderSurchargeData({ tx, orderId, actorUserId })

  const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)
  const after = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { paidTotal: true } })

  const eventData = createOrderEventData(orderId, actorUserId, {
    eventType: 'PAYMENT_UPDATED',
    from: { paymentStatus: previousPaymentStatus, paidTotal: order.paidTotal.toNumber() },
    to: { paymentStatus: newPaymentStatus, paidTotal: after.paidTotal.toNumber() },
  })
  await tx.orderEvent.create({ data: eventData })

  return {
    previousPaymentStatus,
    newPaymentStatus,
    amount: Number(payment.amount),
    method: payment.method,
    lateAdjustmentShiftId: shift?.closed ? shift.shiftId : null,
  }
}
