'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { cancelOrderFulfillmentsData } from '@/features/sales/data/cancel-order-fulfillments.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { releaseOrderReservations } from '@/features/sales/data/release-order-reservations.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { updateOrderCancelledData } from '@/features/sales/data/update-order-cancelled.data'
import type { CancelOrderInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

export async function cancelOrderService(input: CancelOrderInput) {
  const { orderId, cancelledByUserId, reasonCode, reasonText, stockReturnMode, itemIds } = input

  const txResult = await prisma.$transaction(async (tx) => {
    // Fetch with guards — orchestration-level read, accepted pattern in services
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: { fulfillment: { select: { branchId: true } } },
        },
      },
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

    await releaseOrderReservations(tx, orderId)
    await cancelOrderFulfillmentsData(tx, orderId)

    if (stockReturnMode !== 'NONE') {
      const itemsToRestock =
        stockReturnMode === 'RESTOCK_ITEMS'
          ? order.items.filter((i) => itemIds?.includes(i.id))
          : order.items

      await restockOrderInventoryData({
        tx,
        orderId,
        items: itemsToRestock.map((i) => ({
          orderItemId: i.id,
          variantId: i.variantId,
          branchId: i.fulfillment.branchId,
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
        metadata: { reasonCode, reasonText, stockReturnMode },
      })
    )

    return { order: updated, storeId: order.storeId, alreadyCancelled: false as const }
  })

  // Fire-and-forget activity log — only when the order was actually cancelled now
  if (!txResult.alreadyCancelled) {
    try {
      void insertActivityLog({
        userId: cancelledByUserId,
        storeId: txResult.storeId,
        action: ACTIVITY_ACTIONS.ORDER_CANCELLED,
        entityType: ENTITY_TYPES.ORDER,
        entityId: orderId,
        details: `Order cancelled – reason: ${reasonCode ?? reasonText ?? 'unspecified'}`,
      })
    } catch (e) {
      console.error('[cancelOrderService] Activity log error:', e)
    }
  }

  return txResult.order
}
