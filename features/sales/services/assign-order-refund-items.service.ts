import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderRefundItemsData } from '@/features/sales/data/create-order-refund-items.data'
import { getOrderForRefundData } from '@/features/sales/data/get-order-for-refund.data'
import { getOrderItemsReturnedQuantitiesData } from '@/features/sales/data/get-order-items-returned-quantities.data'
import { hasOrderRefundItemsData } from '@/features/sales/data/has-order-refund-items.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { markOrderRefundItemsReviewedData } from '@/features/sales/data/mark-order-refund-items-reviewed.data'
import { assertRefundReturnBranchData } from '@/features/sales/data/refund-return-branch.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import type { AssignOrderRefundItemsInput } from '@/features/sales/types/order-management.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { isPanelRefundAwaitingItems } from '@/features/sales/utils/panel-refunds'
import { resolveRefundItems } from '@/features/sales/utils/resolve-refund-items'
import { toRefundableOrderLines } from '@/features/sales/utils/to-refundable-order-lines'
import { prisma } from '@/lib/prisma'

/**
 * Assign Order Refund Items Service (A1-MP, phase 3)
 *
 * A refund made in the MercadoPago panel reaches Lanzate through the webhook
 * with the money only: MP doesn't know which products came back. This says
 * which lines and units did, and puts them back in stock if asked — without
 * recording any money again.
 *
 * Only for a SUCCEEDED refund the webhook recorded that has no lines yet, and
 * only once (checked under the order lock, so two tabs can't both assign).
 * The lines are checked like any refund (resolveRefundItems): of this sale,
 * never more than what's still unreturned. With no lines, the refund is marked
 * as reviewed ("nothing came back") and stops asking.
 */
export async function assignOrderRefundItemsService(input: AssignOrderRefundItemsInput) {
  const { orderId, orderRefundId, actorUserId, items, returnToStock = false, returnBranchId = null } = input

  const result = await prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)

    const refund = await tx.orderRefund.findFirst({ where: { id: orderRefundId, orderId } })
    if (!refund) throw new Error(ORDER_ERROR_MESSAGES.REFUND_NOT_ASSIGNABLE)
    const isPanelRefund = refund.status === 'SUCCEEDED' && (refund.metadata as { source?: unknown } | null)?.source === 'mp_webhook'
    if (!isPanelRefund) throw new Error(ORDER_ERROR_MESSAGES.REFUND_NOT_ASSIGNABLE)
    const itemsCount = (await hasOrderRefundItemsData(tx, refund.id)) ? 1 : 0
    if (!isPanelRefundAwaitingItems(refund, itemsCount)) throw new Error(ORDER_ERROR_MESSAGES.REFUND_ITEMS_ALREADY_ASSIGNED)

    const order = await getOrderForRefundData(tx, orderId)
    if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    if (items.length === 0) {
      await markOrderRefundItemsReviewedData(tx, refund.id, refund.metadata)
      return { order, refundItems: [] }
    }

    // A sale of a branch archived since needs to know where its units go back (M12)
    await assertRefundReturnBranchData(tx, { orderId, storeId: order.storeId, returnBranchId, returnToStock })

    const returned = await getOrderItemsReturnedQuantitiesData(tx, orderId)
    const refundItems = resolveRefundItems(toRefundableOrderLines(order.items), returned, items)
    await createOrderRefundItemsData(tx, refund.id, refundItems, returnToStock)
    await markOrderRefundItemsReviewedData(tx, refund.id, refund.metadata)

    if (returnToStock && refundItems.length > 0) {
      await restockOrderInventoryData({
        tx,
        orderId,
        orderRefundId: refund.id,
        items: refundItems,
        createdByUserId: actorUserId,
        returnBranchId,
      })
    }

    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'NOTE_ADDED',
        message: 'Products returned for a MercadoPago panel refund.',
        metadata: {
          orderRefundId: refund.id,
          items: refundItems.map(({ orderItemId, quantity }) => ({ orderItemId, quantity })),
          returnToStock: returnToStock && refundItems.length > 0,
        },
      }),
    )

    return { order, refundItems }
  }, STOCK_TRANSACTION_OPTIONS)

  if (result.refundItems.length > 0) {
    void insertActivityLog({
      userId: actorUserId,
      storeId: result.order.storeId,
      action: ACTIVITY_ACTIONS.ORDER_REFUNDED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: 'Products returned for a MercadoPago panel refund',
      detail: { key: 'orderRefundItemsAssigned' },
    }).catch(() => {})
  }

  return { orderId, refundItems: result.refundItems }
}
