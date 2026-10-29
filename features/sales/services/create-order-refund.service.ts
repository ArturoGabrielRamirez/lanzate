'use server'

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import { getOrderForRefundData } from '@/features/sales/data/get-order-for-refund.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { sumSucceededOrderRefundsData } from '@/features/sales/data/sum-succeeded-order-refunds.data'
import type { CreateOrderRefundInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { prisma } from '@/lib/prisma'

export async function createOrderRefundService(input: CreateOrderRefundInput) {
  const { orderId, amount, reason, actorUserId, orderPaymentId, stockReturnMode, itemIds } = input

  // Server-side guard, independent of the client-only yup validation on
  // refundOrderSchema (`.positive()`) — that schema only runs in the dialog's
  // form, not against a direct call to this service/action. Without this, a
  // zero or negative amount would sail through the balance check below
  // (`amount.greaterThan(refundableBalance)` is false for both) and create a
  // bogus OrderRefund row: a negative amount would make sumSucceededOrderRefundsData
  // return a negative total on the next call, inflating refundableBalance beyond
  // what was ever actually paid for every refund attempted afterward.
  // Prisma.Decimal#isPositive() treats zero as positive (sign !== -1), so it's
  // not the right check here — use an explicit `<= 0` comparison instead.
  if (amount.lessThanOrEqualTo(0)) {
    throw new Error('REFUND_AMOUNT_MUST_BE_POSITIVE')
  }

  return prisma.$transaction(async (tx) => {
    // Lock the order BEFORE reading the balance: two refunds submitted at the
    // same time (two tabs, a double click) would otherwise both read the same
    // "paid − already refunded" and both pass the check below, recording more
    // than was ever paid. With the lock, the second one waits for the first to
    // commit and then sees its refund (sales-full-audit-2026-10-28.md, A2).
    await lockOrderForUpdateData(tx, orderId)

    const order = await getOrderForRefundData(tx, orderId)
    if (!order) throw new Error('Order not found')

    // Deliberately NOT gated on order.lifecycleStatus (docs/inventory-cancel-refund.md,
    // hallazgo 6, product decision 2026-10-10): money refunds and stock restocking are
    // independent concerns, and a CANCELLED order must still be refundable — otherwise
    // cancelling without restocking permanently strands the customer's money with no
    // path back. Safe to allow unconditionally because:
    // - recalculateOrderPaymentStatus only reads payments/refunds, never lifecycleStatus.
    // - restockOrderInventoryData (below, when stockReturnMode !== 'NONE') caps the
    //   restocked quantity per OrderItem against ANY prior CANCEL_RESTOCK/RETURN_RESTOCK
    //   movement (hallazgos 1/2) — calling it again after a cancellation that already
    //   restocked everything just restocks 0 more, it never double-restocks.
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
          detail: { key: 'orderRefunded', params: { amount: amount.toFixed(2), currency: String(result.order.currency) } },
        })
      } catch {}
    })()
    return result
  })
}
