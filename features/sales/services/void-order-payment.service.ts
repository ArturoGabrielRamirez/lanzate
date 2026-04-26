'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { voidOrderPaymentData } from '@/features/sales/data/void-order-payment.data'
import type { VoidOrderPaymentInput } from '@/features/sales/types/order-management.types'
import { prisma } from '@/lib/prisma'

/**
 * Void Order Payment Service
 *
 * Cancels an existing CAPTURED payment, recalculates the order's payment status,
 * and records an audit event. Does NOT reverse inventory.
 */
export async function voidOrderPaymentService(
  userId: string,
  input: VoidOrderPaymentInput
): Promise<{ orderId: string; paymentStatus: string }> {
  const { orderId, paymentId } = input

  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      store: { ownerId: userId },
    },
    select: { id: true, storeId: true },
  })

  if (!order) throw new Error(`Order not found or access denied: ${orderId}`)

  let newPaymentStatus: string

  await prisma.$transaction(async (tx) => {
    const result = await voidOrderPaymentData({ tx, orderId, paymentId, actorUserId: userId })
    newPaymentStatus = result.newPaymentStatus
  })

  try {
    void insertActivityLog({
      userId,
      storeId: order.storeId,
      action: ACTIVITY_ACTIONS.ORDER_UPDATED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: 'Payment voided',
    })
  } catch (e) {
    console.error('[voidOrderPaymentService] Activity log error:', e)
  }

  return { orderId, paymentStatus: newPaymentStatus! }
}
