'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import { getOrderForRefundData } from '@/features/sales/data/get-order-for-refund.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { sumSucceededOrderRefundsData } from '@/features/sales/data/sum-succeeded-order-refunds.data'
import type { CreateOrderRefundInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

export async function createOrderRefundService(input: CreateOrderRefundInput) {
  const { orderId, amount, reason, actorUserId, orderPaymentId, stockReturnMode, itemIds } = input

  return prisma.$transaction(async (tx) => {
    const order = await getOrderForRefundData(tx, orderId)
    if (!order) throw new Error('Order not found')

    if (order.lifecycleStatus === 'CANCELLED') {
      throw new Error('CANNOT_REFUND_CANCELLED_ORDER')
    }

    const alreadyRefunded = await sumSucceededOrderRefundsData(tx, orderId)
    const refundableBalance = order.paidTotal.sub(alreadyRefunded)

    if (amount.greaterThan(refundableBalance)) {
      throw new Error('REFUND_EXCEEDS_REFUNDABLE_BALANCE')
    }

    const createdRefund = await createOrderRefundData(tx, {
      orderId,
      orderPaymentId,
      amount,
      currency: order.currency,
      reason,
    })

    const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)

    if (stockReturnMode && stockReturnMode !== 'NONE') {
      const itemsToRestock =
        stockReturnMode === 'RESTOCK_ITEMS'
          ? order.items.filter((i) => itemIds?.includes(i.id))
          : order.items

      await restockOrderInventoryData({
        tx,
        orderId,
        orderRefundId: createdRefund.id,
        items: itemsToRestock.map((i) => ({
          orderItemId: i.id,
          variantId: i.variantId,
          branchId: i.fulfillment.branchId,
          quantity: i.quantity,
        })),
        createdByUserId: actorUserId,
      })
    }

    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'REFUNDED',
        metadata: {
          amount: amount.toNumber(),
          orderPaymentId,
          stockReturnMode: stockReturnMode ?? 'NONE',
          paymentStatus: newPaymentStatus,
        },
      })
    )

    return {
      refund: createdRefund,
      order: { ...order, paymentStatus: newPaymentStatus },
    }
  }).then((result) => {
    void (async () => {
      try {
        await insertActivityLog({
          userId: actorUserId,
          storeId: result.order.storeId,
          action: ACTIVITY_ACTIONS.ORDER_REFUNDED,
          entityType: ENTITY_TYPES.ORDER,
          entityId: orderId,
          details: `Order refunded – amount: ${amount.toFixed(2)} ${result.order.currency}`,
        })
      } catch {}
    })()
    return result
  })
}
