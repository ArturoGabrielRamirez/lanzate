'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { isUniqueViolationOn } from '@/features/global/utils/unique-violation'
import { cancelOrderFulfillmentsData } from '@/features/sales/data/cancel-order-fulfillments.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { releaseOrderReservations } from '@/features/sales/data/release-order-reservations.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { updateOrderCancelledData } from '@/features/sales/data/update-order-cancelled.data'
import { retireOrderMpPaymentLinksService } from '@/features/sales/services/retire-order-mp-payment-links.service'
import type { CancelOrderInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

/**
 * Detects the unique-constraint violation on `OrderCancellation.orderId`
 * (schema.prisma, `orderId @unique`) — the error a request gets when it
 * loses a concurrent-cancellation race: both transactions can read the
 * order as "not cancelled yet", but Postgres serializes them (on the final
 * `orders` row UPDATE, or earlier on `restockOrderInventoryData`'s own
 * `SELECT ... FOR UPDATE` when `stockReturnMode !== 'NONE'`), so the second
 * transaction's own `cancellation.create()` collides with the row the first
 * one already committed. Narrowed to exactly the `orderId` column
 * (isUniqueViolationOn — Prisma 7's adapter reports the columns, never
 * `meta.target`, M31) so an unrelated P2002 elsewhere in this transaction (there isn't one
 * today, but this guards future additions) isn't misreported as "already
 * cancelled" — see docs/inventory-cancel-refund.md, hallazgo 5.
 */
function isOrderAlreadyCancelledConflict(error: unknown): boolean {
  return isUniqueViolationOn(error, ['orderId'])
}

export async function cancelOrderService(input: CancelOrderInput) {
  const { orderId, cancelledByUserId, reasonCode, reasonText, stockReturnMode, itemIds, onlyIfReservationExpiredBefore } = input

  const txResult = await prisma
    .$transaction(async (tx) => {
      // Same lock as charging the order (M4): a cancel and a payment at the
      // same instant are serialized, so the second one sees what the first did
      await lockOrderForUpdateData(tx, orderId)

      // Fetch with guards — orchestration-level read, accepted pattern in services
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      })

      if (!order) {
        throw new Error('Order not found')
      }

      if (order.lifecycleStatus === 'CANCELLED') {
        return { order, alreadyCancelled: true as const }
      }

      if (order.lifecycleStatus === 'COMPLETED') {
        throw new Error('CANNOT_CANCEL_COMPLETED_ORDER')
      }

      // What was already picked up or delivered left the store (D7): handed
      // over unpaid, the order is still open, but cancelling it never puts
      // those goods back into stock. A delivery still on its way can come back.
      const handedOver = await tx.orderFulfillment.findMany({
        where: { orderId, status: 'COMPLETED' },
        select: { id: true },
      })
      const handedOverIds = new Set(handedOver.map((f) => f.id))

      // The reservation-expiry job read this order before the lock: re-check
      // it now, so a handover or a payment at the same instant isn't undone
      if (onlyIfReservationExpiredBefore) {
        const stillExpired =
          order.paymentStatus === 'UNPAID' &&
          handedOverIds.size === 0 &&
          (await tx.orderFulfillment.count({
            where: { orderId, deliveryStatus: { in: ['IN_TRANSIT', 'ARRIVING'] } },
          })) === 0 &&
          (await tx.inventoryReservation.count({
            where: { orderId, status: 'ACTIVE', expiresAt: { lte: onlyIfReservationExpiredBefore } },
          })) > 0
        // Nothing to cancel: the caller sees the order still OPEN
        if (!stillExpired) return { order, alreadyCancelled: true as const }
      }

      await releaseOrderReservations(tx, orderId)
      await cancelOrderFulfillmentsData(tx, orderId)

      const handedOverItemIds = order.items.filter((i) => handedOverIds.has(i.fulfillmentId)).map((i) => i.id)

      if (stockReturnMode !== 'NONE') {
        const itemsToRestock = (
          stockReturnMode === 'RESTOCK_ITEMS'
            ? order.items.filter((i) => itemIds?.includes(i.id))
            : order.items
        ).filter((i) => !handedOverIds.has(i.fulfillmentId))

        await restockOrderInventoryData({
          tx,
          orderId,
          items: itemsToRestock.map((i) => ({
            orderItemId: i.id,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
          createdByUserId: cancelledByUserId,
        })
      }

      const updated = await updateOrderCancelledData(tx, {
        orderId,
        cancelledByUserId,
        reasonCode,
        reasonText,
        stockReturnMode,
      })

      await insertOrderEventData(
        tx,
        createOrderEventData(orderId, cancelledByUserId, {
          eventType: 'CANCELLED',
          from: { lifecycleStatus: order.lifecycleStatus, paymentStatus: order.paymentStatus },
          to: { lifecycleStatus: 'CANCELLED' },
          metadata: {
            reasonCode,
            reasonText,
            stockReturnMode,
            ...(handedOverItemIds.length > 0 ? { handedOverNotRestocked: handedOverItemIds } : {}),
          },
        })
      )

      return { order: updated, storeId: order.storeId, alreadyCancelled: false as const }
    }, STOCK_TRANSACTION_OPTIONS)
    .catch(async (error) => {
      if (!isOrderAlreadyCancelledConflict(error)) throw error

      // Lost the race: the other request already committed CANCELLED +
      // OrderCancellation. Postgres rolled back this whole transaction (a
      // failed statement poisons the rest of it — no partial commit without
      // a savepoint), so none of this request's stock/reservation changes
      // were persisted. Safe to just report success, same as the early
      // return above for a plain "already cancelled" read.
      const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
      return { order, alreadyCancelled: true as const }
    })

  // A cancelled order stops taking Mercado Pago payments (block 2, A5)
  if (!txResult.alreadyCancelled) await retireOrderMpPaymentLinksService(orderId)

  // Fire-and-forget activity log — only when the order was actually cancelled
  // now, by someone (its userId is a required FK; the system has no user)
  if (!txResult.alreadyCancelled && cancelledByUserId) {
    try {
      void insertActivityLog({
        userId: cancelledByUserId,
        storeId: txResult.storeId,
        action: ACTIVITY_ACTIONS.ORDER_CANCELLED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: orderId,
        details: `Order cancelled – reason: ${reasonCode ?? reasonText ?? 'unspecified'}`,
        detail: { key: 'orderCancelled', params: { reason: String(reasonCode ?? reasonText ?? '') } },
      })
    } catch (e) {
      console.error('[cancelOrderService] Activity log error:', e)
    }
  }

  return txResult.order
}
