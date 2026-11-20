'use server'

import { notifyCashEvent } from '@/features/cash-registers/services/notify-cash-event.service'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { fireLog } from '@/features/global/utils/fire-log'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { voidOrderPaymentData } from '@/features/sales/data/void-order-payment.data'
import type { VoidOrderPaymentServiceInput } from '@/features/sales/types/order-management.types'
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
 *
 * Cash registers (§4.9): a payment of a shift follows R6 (see
 * voidOrderPaymentData); when the shift was already closed, the adjustment is
 * written there and announced here after the commit (`LATE_ADJUSTMENT`).
 */
export async function voidOrderPaymentService(
  userId: string,
  storeId: string,
  input: VoidOrderPaymentServiceInput
): Promise<{ orderId: string; paymentStatus: string }> {
  const { orderId, paymentId, reason, cashActor } = input

  const order = await prisma.order.findFirst({
    where: { id: orderId, storeId },
    select: { id: true, storeId: true },
  })

  if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

  const { newPaymentStatus, lateAdjustmentShiftId } = await prisma.$transaction(
    (tx) => voidOrderPaymentData({ tx, orderId, paymentId, actorUserId: userId, cashActor, reason }),
    STOCK_TRANSACTION_OPTIONS
  )

  if (lateAdjustmentShiftId) {
    notifyCashEvent({
      kind: 'LATE_ADJUSTMENT',
      storeId: order.storeId,
      actorUserId: userId,
      shiftId: lateAdjustmentShiftId,
      adjustmentKind: 'PAYMENT_VOIDED',
      orderId,
    })
  }

  fireLog({
    userId,
    storeId: order.storeId,
    action: ACTIVITY_ACTIONS.ORDER_UPDATED,
    entityType: ENTITY_TYPES.ORDER,
    entityId: orderId,
    details: 'Payment voided',
    detail: { key: 'paymentVoided' },
  })

  return { orderId, paymentStatus: newPaymentStatus }
}
