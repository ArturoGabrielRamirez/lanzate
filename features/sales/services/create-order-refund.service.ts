'use server'

import { resolveRefundCashSource } from '@/features/cash-registers/services/resolve-refund-cash-source.service'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderRefundItemsData } from '@/features/sales/data/create-order-refund-items.data'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import { getOrderForRefundData } from '@/features/sales/data/get-order-for-refund.data'
import { getOrderItemsReturnedQuantitiesData } from '@/features/sales/data/get-order-items-returned-quantities.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { assertRefundReturnBranchData } from '@/features/sales/data/refund-return-branch.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { sumSucceededOrderRefundsData } from '@/features/sales/data/sum-succeeded-order-refunds.data'
import type { CreateOrderRefundInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { resolveRefundItems } from '@/features/sales/utils/resolve-refund-items'
import { toRefundableOrderLines } from '@/features/sales/utils/to-refundable-order-lines'
import { prisma } from '@/lib/prisma'

/**
 * Cash registers (§4.10): with the store's mode not DISABLED, a local refund
 * says where the money comes from (`cashSource`). From the drawer
 * (`CASH_DRAWER`) it leaves the refunder's open shift; an employee without one
 * is rejected, the owner refunds "sin caja". Outside the drawer it belongs to
 * no shift. The shift is resolved right after the order lock (order → shift
 * SHARE → refund) and before anything is written. Mercado Pago refunds never
 * come through here.
 */
export async function createOrderRefundService(input: CreateOrderRefundInput) {
  const { orderId, amount, reason, actorUserId, items = [], returnToStock = false, returnBranchId = null, cashSource, cashActor } = input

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
    throw new Error(ORDER_ERROR_MESSAGES.REFUND_AMOUNT_MUST_BE_POSITIVE)
  }

  return prisma.$transaction(async (tx) => {
    // Lock the order BEFORE reading the balance: two refunds submitted at the
    // same time (two tabs, a double click) would otherwise both read the same
    // "paid − already refunded" and both pass the check below, recording more
    // than was ever paid. With the lock, the second one waits for the first to
    // commit and then sees its refund (sales-full-audit-2026-10-28.md, A2).
    await lockOrderForUpdateData(tx, orderId)

    const order = await getOrderForRefundData(tx, orderId)
    if (!order) throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)

    const refundCash = await resolveRefundCashSource({ tx, storeId: order.storeId, actorUserId, actor: cashActor, cashSource })

    // A sale of a branch archived since needs to know where its units go back (M12)
    await assertRefundReturnBranchData(tx, { orderId, storeId: order.storeId, returnBranchId, returnToStock: returnToStock && items.length > 0 })

    // Deliberately NOT gated on order.lifecycleStatus (docs/inventory-cancel-refund.md,
    // hallazgo 6, product decision 2026-10-10): money refunds and stock restocking are
    // independent concerns, and a CANCELLED order must still be refundable — otherwise
    // cancelling without restocking permanently strands the customer's money with no
    // path back. Safe to allow unconditionally because:
    // - recalculateOrderPaymentStatus only reads payments/refunds, never lifecycleStatus.
    // - restockOrderInventoryData (below, when returnToStock) caps the
    //   restocked quantity per OrderItem against ANY prior CANCEL_RESTOCK/RETURN_RESTOCK
    //   movement (hallazgos 1/2) — calling it again after a cancellation that already
    //   restocked everything just restocks 0 more, it never double-restocks.
    // A MercadoPago refund still on its way counts too (A1-MP)
    const alreadyRefunded = await sumSucceededOrderRefundsData(tx, orderId, { includePending: true })
    const refundableBalance = order.paidTotal.sub(alreadyRefunded)

    if (amount.greaterThan(refundableBalance)) {
      throw new Error(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE)
    }

    // The lines and units the customer gives back (audit A1): each must belong
    // to the order and not exceed what's still unreturned, read under the lock
    // so two refunds can't return the same unit. The amount stays editable —
    // it is checked against the balance above, not against these items.
    const returned = await getOrderItemsReturnedQuantitiesData(tx, orderId)
    const refundItems = resolveRefundItems(toRefundableOrderLines(order.items), returned, items)

    // Never tied to a payment (M20): the webhook and the order detail read
    // refunds per payment, so one pointed at another order's MercadoPago
    // payment would mark it as given back when it isn't
    const createdRefund = await createOrderRefundData(tx, {
      orderId,
      amount,
      currency: order.currency,
      reason,
      // Both null with cash registers off: the row stays as before
      cashSource: refundCash.cashSource,
      cashShiftId: refundCash.cashShiftId,
    })

    await createOrderRefundItemsData(tx, createdRefund.id, refundItems, returnToStock)

    const newPaymentStatus = await recalculateOrderPaymentStatus(tx, orderId)

    // Only the picked units go back, never the whole sale (audit A1)
    if (returnToStock && refundItems.length > 0) {
      await restockOrderInventoryData({
        tx,
        orderId,
        orderRefundId: createdRefund.id,
        items: refundItems,
        createdByUserId: actorUserId,
        returnBranchId,
      })
    }

    await insertOrderEventData(
      tx,
      createOrderEventData(orderId, actorUserId, {
        eventType: 'REFUNDED',
        metadata: {
          amount: amount.toNumber(),
          items: refundItems.map(({ orderItemId, quantity }) => ({ orderItemId, quantity })),
          returnToStock: returnToStock && refundItems.length > 0,
          paymentStatus: newPaymentStatus,
        },
      })
    )

    return {
      refund: createdRefund,
      order: { ...order, paymentStatus: newPaymentStatus },
    }
  }, STOCK_TRANSACTION_OPTIONS).then((result) => {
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
