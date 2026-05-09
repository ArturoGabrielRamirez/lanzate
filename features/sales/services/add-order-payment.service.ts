'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import type { AddOrderPaymentInput, AddOrderPaymentResult } from '@/features/sales/types/order-creation.types'
import { prisma } from '@/lib/prisma'


/**
 * Add Order Payment Service
 *
 * Adds one or more in-person payments to an existing OPEN/UNPAID POS order.
 * On payment completion, deducts inventory and completes lifecycle if applicable.
 *
 * Accepts an optional `reference` field (e.g. transaction ID / MP payment ID)
 * that is persisted into OrderPayment.metadata for display in order detail.
 *
 * Only supports in-person POS methods (CASH, CARD, TRANSFER, OTHER).
 * MERCADOPAGO payments go through the storefront checkout flow.
 */
export async function addOrderPaymentService(
  userId: string,
  input: AddOrderPaymentInput
): Promise<AddOrderPaymentResult> {
  const { orderId, payments, reference } = input

  if (payments.length === 0) {
    throw new Error('At least one payment is required')
  }

  // Verify order exists and user has access (via store ownership)
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      store: { ownerId: userId },
    },
    select: { id: true, branchId: true, storeId: true },
  })

  if (!order) throw new Error(`Order not found or access denied: ${orderId}`)

  await prisma.$transaction(async (tx) => {
    await addOrderPaymentData({
      tx,
      orderId,
      branchId: order.branchId,
      payments,
      createdByUserId: userId,
    })
  })

  // If a reference was provided, update all newly-created payments for this order
  // with the reference in their metadata
  if (reference?.trim()) {
    const recentPayments = await prisma.orderPayment.findMany({
      where: { orderId, status: 'CAPTURED' },
      select: { id: true, metadata: true },
      orderBy: { createdAt: 'desc' },
      take: payments.length,
    })

    for (const payment of recentPayments) {
      const existingMeta = (payment.metadata as Record<string, unknown>) ?? {}
      await prisma.orderPayment.update({
        where: { id: payment.id },
        data: {
          metadata: { ...existingMeta, reference: reference.trim() },
        },
      })
    }
  }

  const updated = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { paymentStatus: true },
  })

  // Fire-and-forget activity log when order reaches fully-paid state
  if (updated.paymentStatus === 'PAID') {
    try {
      void insertActivityLog({
        userId,
        storeId: order.storeId,
        action: ACTIVITY_ACTIONS.ORDER_COMPLETED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: orderId,
        details: 'Order marked as fully paid',
      })
    } catch (e) {
      console.error('[addOrderPaymentService] Activity log error:', e)
    }
  }

  return { orderId, paymentStatus: updated.paymentStatus }
}
