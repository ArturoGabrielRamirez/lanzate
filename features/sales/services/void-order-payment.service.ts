'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { voidOrderPaymentData } from '@/features/sales/data/void-order-payment.data'
import type { VoidOrderPaymentInput } from '@/features/sales/types/order-management.types'
import { prisma } from '@/lib/prisma'

/**
 * Void Order Payment Service
 *
 * Cancels an existing CAPTURED payment, recalculates the order's payment status,
 * and records an audit event. Does NOT reverse inventory.
 *
 * The order is looked up in the store the action already checked access to
 * (with "can_process_refunds") — employees with that permission can void too,
 * not only the owner (point 13).
 *
 * The order is locked first (in voidOrderPaymentData), like charging,
 * cancelling, refunding and handing over (M4).
 */
export async function voidOrderPaymentService(
  userId: string,
  storeId: string,
  input: VoidOrderPaymentInput
): Promise<{ orderId: string; paymentStatus: string }> {
  const { orderId, paymentId } = input

  const order = await prisma.order.findFirst({
    where: { id: orderId, storeId },
    select: { id: true, storeId: true },
  })

  if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

  let newPaymentStatus: string

  await prisma.$transaction(async (tx) => {
    const result = await voidOrderPaymentData({ tx, orderId, paymentId, actorUserId: userId })
    newPaymentStatus = result.newPaymentStatus
  }, STOCK_TRANSACTION_OPTIONS)

  try {
    void insertActivityLog({
      userId,
      storeId: order.storeId,
      action: ACTIVITY_ACTIONS.ORDER_UPDATED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: 'Payment voided',
      detail: { key: 'paymentVoided' },
    })
  } catch (e) {
    console.error('[voidOrderPaymentService] Activity log error:', e)
  }

  return { orderId, paymentStatus: newPaymentStatus! }
}
