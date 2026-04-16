'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import type { ChangeOrderPaymentMethodInput, ChangeOrderPaymentMethodResult } from '@/features/sales/types/order-management.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

/**
 * Change Order Payment Method Service
 *
 * Atomically cancels the existing CAPTURED payment and re-creates it with the new
 * method and the same amount. Inventory is NOT re-deducted (skipInventoryDeduction).
 * A single PAYMENT_METHOD_CHANGED event is written to the audit trail.
 */
export async function changeOrderPaymentMethodService(
  userId: string,
  input: ChangeOrderPaymentMethodInput
): Promise<ChangeOrderPaymentMethodResult> {
  const { orderId, paymentId, newMethod } = input

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      store: { ownerId: userId },
    },
    select: { id: true, storeId: true, branchId: true },
  })

  if (!order) throw new Error(`Order not found or access denied: ${orderId}`)

  let finalPaymentStatus: string

  await prisma.$transaction(async (tx) => {
    // Fetch the payment inside the transaction for a consistent read
    const payment = await tx.orderPayment.findUnique({
      where: { id: paymentId },
      select: { id: true, status: true, method: true, amount: true, orderId: true },
    })

    if (!payment) throw new Error(`Payment not found: ${paymentId}`)
    if (payment.orderId !== orderId) throw new Error(`Payment ${paymentId} does not belong to order ${orderId}`)
    if (payment.status !== 'CAPTURED') throw new Error(`Only CAPTURED payments can have their method changed. Current status: ${payment.status}`)
    if (payment.method === 'MERCADOPAGO') throw new Error('MercadoPago payment methods cannot be changed manually')

    const orderRecord = await tx.order.findUnique({
      where: { id: orderId },
      select: { lifecycleStatus: true, paymentStatus: true },
    })

    if (!orderRecord) throw new Error(`Order not found: ${orderId}`)
    if (orderRecord.lifecycleStatus === 'CANCELLED' || orderRecord.lifecycleStatus === 'COMPLETED') {
      throw new Error(`Cannot change payment method on a ${orderRecord.lifecycleStatus} order`)
    }

    const previousPaymentStatus = orderRecord.paymentStatus
    const oldMethod = payment.method
    const amount = Number(payment.amount)

    // Cancel the old payment (direct update — no void data fn to avoid a duplicate event)
    await tx.orderPayment.update({
      where: { id: paymentId },
      data: { status: 'CANCELLED' },
    })

    // Re-add with the new method, skipping inventory deduction and internal event
    await addOrderPaymentData({
      tx,
      orderId,
      branchId: order.branchId,
      payments: [{ method: newMethod, amount }],
      createdByUserId: userId,
      skipInventoryDeduction: true,
      skipEvent: true,
    })

    // Get the updated payment status after re-add
    const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)
    finalPaymentStatus = newPaymentStatus

    // Write a single descriptive audit event for the method change
    const eventData = createOrderEventData(orderId, userId, {
      eventType: 'PAYMENT_METHOD_CHANGED',
      from: { method: oldMethod, paymentStatus: previousPaymentStatus, paidTotal: 0 },
      to: { method: newMethod, paymentStatus: newPaymentStatus, paidTotal: 0 },
    })
    await tx.orderEvent.create({ data: eventData })
  })

  try {
    void insertActivityLog({
      userId,
      storeId: order.storeId,
      action: ACTIVITY_ACTIONS.ORDER_UPDATED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: `Payment method changed to ${newMethod}`,
    })
  } catch (e) {
    console.error('[changeOrderPaymentMethodService] Activity log error:', e)
  }

  return { orderId, paymentStatus: finalPaymentStatus! }
}
