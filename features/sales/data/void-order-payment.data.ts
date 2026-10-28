import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { refreshOrderSurchargeData } from '@/features/sales/data/refresh-order-surcharge.data'
import type { VoidOrderPaymentDataInput, VoidOrderPaymentDataResult } from '@/features/sales/types/order-creation.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'

/**
 * Void Order Payment (data layer)
 *
 * Sets an existing CAPTURED payment to CANCELLED, recalculates the order's
 * payment status, and creates a PAYMENT_UPDATED audit event.
 *
 * Does NOT reverse inventory — assumes items were already prepared or delivered.
 * Must be called inside a prisma.$transaction.
 */
export async function voidOrderPaymentData(
  input: VoidOrderPaymentDataInput
): Promise<VoidOrderPaymentDataResult> {
  const { tx, orderId, paymentId, actorUserId } = input

  const payment = await tx.orderPayment.findUnique({
    where: { id: paymentId },
    select: { id: true, status: true, method: true, amount: true, orderId: true },
  })

  if (!payment) throw new Error(`Payment not found: ${paymentId}`)
  if (payment.orderId !== orderId) throw new Error(`Payment ${paymentId} does not belong to order ${orderId}`)
  if (payment.status !== 'CAPTURED') throw new Error(`Only CAPTURED payments can be voided. Current status: ${payment.status}`)
  if (payment.method === 'MERCADOPAGO') throw new Error('MercadoPago payments cannot be voided manually')

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: { lifecycleStatus: true, paymentStatus: true },
  })

  if (!order) throw new Error(`Order not found: ${orderId}`)
  if (order.lifecycleStatus === 'CANCELLED' || order.lifecycleStatus === 'COMPLETED') {
    throw new Error(`Cannot void payment on a ${order.lifecycleStatus} order`)
  }

  const previousPaymentStatus = order.paymentStatus

  await tx.orderPayment.update({
    where: { id: paymentId },
    data: { status: 'CANCELLED' },
  })

  // The voided payment's surcharge leaves the order total (point 14)
  await refreshOrderSurchargeData({ tx, orderId, actorUserId })

  const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)

  const eventData = createOrderEventData(orderId, actorUserId, {
    eventType: 'PAYMENT_UPDATED',
    from: { paymentStatus: previousPaymentStatus, paidTotal: 0 },
    to: { paymentStatus: newPaymentStatus, paidTotal: 0 },
  })
  await tx.orderEvent.create({ data: eventData })

  return {
    previousPaymentStatus,
    newPaymentStatus,
    amount: Number(payment.amount),
    method: payment.method,
  }
}
