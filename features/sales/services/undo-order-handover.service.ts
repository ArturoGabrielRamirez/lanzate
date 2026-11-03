import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getHandoverUndoBlockerData } from '@/features/sales/data/get-handover-undo-blocker.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import type { UndoOrderHandoverInput } from '@/features/sales/types/order-management.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

/**
 * Undo Order Handover Service (M29 resto)
 *
 * "Deshacer retiro/entrega": a PICKED_UP or DELIVERED fulfillment, marked by
 * mistake or that came back to the store, goes back to the step before it
 * (READY_FOR_PICKUP / AWAITING_COURIER) and the order — auto-completed when
 * the fulfillment finished — goes back to OPEN. Doesn't touch stock (it left
 * at the sale, D7 included) or payments.
 *
 * Deliberately NOT resolveFulfillmentTransition/updateOrderFulfillmentService:
 * those assume a COMPLETED fulfillment is closed for good (OPEN_STATUSES).
 * This is its own service — different permission (owner or can_process_refunds
 * / can_manage_store, checked by the caller), a mandatory reason, and a 48h
 * window from getHandoverUndoBlockerData, re-checked here under the order lock.
 */
export async function undoOrderHandoverService(input: UndoOrderHandoverInput): Promise<void> {
  const { orderId, fulfillmentId, actorUserId, reason } = input

  await prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)

    // Re-checked here too, not just the action — same reasoning as the deposit
    // decision on cancelling (cancel-order.service.ts): the gate matters, not
    // just the caller that happens to enforce it today
    if (!reason.trim()) throw new PosOrderError(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_REASON_REQUIRED)

    const blocker = await getHandoverUndoBlockerData(tx, orderId, fulfillmentId)
    if (blocker === 'NOT_COMPLETED') throw new PosOrderError(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_NOT_COMPLETED)
    if (blocker === 'WINDOW_EXPIRED') throw new PosOrderError(ORDER_ERROR_MESSAGES.HANDOVER_UNDO_WINDOW_EXPIRED)

    const fulfillment = await tx.orderFulfillment.findFirstOrThrow({
      where: { id: fulfillmentId, orderId },
      select: { type: true, pickupStatus: true, deliveryStatus: true },
    })
    const isPickup = fulfillment.type === 'PICKUP'
    const fromSubStatus = isPickup ? fulfillment.pickupStatus : fulfillment.deliveryStatus
    // AWAITING_COURIER is DELIVERY's first sub-status (reopenedFulfillmentStatus
    // uses the same rule) — PENDING, not IN_PROGRESS, once it's back there
    const toSubStatus = isPickup ? 'READY_FOR_PICKUP' : 'AWAITING_COURIER'
    const toStatus = isPickup ? 'IN_PROGRESS' : 'PENDING'

    await tx.orderFulfillment.update({
      where: { id: fulfillmentId },
      data: {
        status: toStatus,
        completedAt: null,
        ...(isPickup ? { pickupStatus: 'READY_FOR_PICKUP' as const } : { deliveryStatus: 'AWAITING_COURIER' as const }),
      },
    })

    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { lifecycleStatus: true } })
    if (order.lifecycleStatus === 'COMPLETED') {
      await tx.order.update({ where: { id: orderId }, data: { lifecycleStatus: 'OPEN', completedAt: null } })
    }

    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'NOTE_ADDED',
        message: reason.trim(),
        metadata: { handoverUndone: { fulfillmentId, fromSubStatus: fromSubStatus ?? '', toSubStatus } },
      }),
    )
    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: { fulfillmentStatus: 'COMPLETED', subStatus: fromSubStatus },
        to: { fulfillmentStatus: toStatus, subStatus: toSubStatus },
      }),
    )
  }, STOCK_TRANSACTION_OPTIONS)
}
