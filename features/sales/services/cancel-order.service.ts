'use server'

import { resolveRefundCashSource } from '@/features/cash-registers/services/resolve-refund-cash-source.service'
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants'
import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { fireLog } from '@/features/global/utils/fire-log'
import { isUniqueViolationOn } from '@/features/global/utils/unique-violation'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { cancelOrderFulfillmentsData } from '@/features/sales/data/cancel-order-fulfillments.data'
import { createOrderRefundData } from '@/features/sales/data/create-order-refund.data'
import { getOrderLocalRefundableAmountData } from '@/features/sales/data/get-order-local-refundable-amount.data'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import { recalculateOrderPaymentStatus } from '@/features/sales/data/recalculate-order-payment-status.data'
import { releaseOrderReservations } from '@/features/sales/data/release-order-reservations.data'
import { restockOrderInventoryData } from '@/features/sales/data/restock-order-inventory.data'
import { revokeDigitalGrantsData } from '@/features/sales/data/revoke-digital-grants.data'
import { updateOrderCancelledData } from '@/features/sales/data/update-order-cancelled.data'
import { retireOrderMpPaymentLinksService } from '@/features/sales/services/retire-order-mp-payment-links.service'
import type { CancelOrderInput } from '@/features/sales/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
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
  const { orderId, cancelledByUserId, reasonCode, reasonText, stockReturnMode, itemIds, onlyIfReservationExpiredBefore, depositDecision, cashActor } = input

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
        throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
      }

      if (order.lifecycleStatus === 'CANCELLED') {
        return { order, alreadyCancelled: true as const, depositRefundId: null, depositAmount: 0 }
      }

      if (order.lifecycleStatus === 'COMPLETED') {
        throw new Error(ORDER_ERROR_MESSAGES.CANNOT_CANCEL_COMPLETED_ORDER)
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
        if (!stillExpired) return { order, alreadyCancelled: true as const, depositRefundId: null, depositAmount: 0 }
      }

      // Cash registers (§4.10): the deposit given back leaves the drawer of the
      // canceller's shift, or goes outside it. Resolved here, right after the
      // order lock and before anything is written (order → shift SHARE → …), not
      // where the refund is created after the stock. Nothing changes for the
      // system (no actor), for "Sin cajas", or when the deposit is kept.
      const depositCash =
        depositDecision?.choice === 'REFUND' && cashActor && cancelledByUserId
          ? await resolveRefundCashSource({
              tx,
              storeId: order.storeId,
              actorUserId: cancelledByUserId,
              actor: cashActor,
              cashSource: depositDecision.cashSource,
            })
          : null

      await releaseOrderReservations(tx, orderId)
      await cancelOrderFulfillmentsData(tx, orderId)
      // A digital product already released stays COMPLETED above: its access
      // is pulled here, links included (sales-digital-delivery-plan.md, fase 5)
      await revokeDigitalGrantsData(tx, { orderId, reason: 'CANCELLED', actorUserId: cancelledByUserId })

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

      // Money charged in person, if any is left to decide on (the "seña al
      // cancelar" bajo): recomputed fresh under this same lock, never trusting
      // what the caller passed — this is also what keeps cancelling and
      // refunding atomic, instead of two separate steps that could leave the
      // order cancelled with the money still unresolved.
      const localAmount = await getOrderLocalRefundableAmountData(tx, orderId)
      let depositRefundId: string | null = null
      let depositMetadata: Record<string, unknown> = {}
      if (localAmount.greaterThan(0)) {
        if (!depositDecision) {
          throw new PosOrderError(ORDER_ERROR_MESSAGES.DEPOSIT_DECISION_REQUIRED, { amount: localAmount.toNumber() })
        }
        if (depositDecision.choice === 'REFUND') {
          const refund = await createOrderRefundData(tx, {
            orderId,
            amount: localAmount,
            currency: order.currency,
            reason: reasonText ?? undefined,
            cashSource: depositCash?.cashSource ?? null,
            cashShiftId: depositCash?.cashShiftId ?? null,
          })
          await recalculateOrderPaymentStatus(tx, orderId)
          depositRefundId = refund.id
          depositMetadata = { depositRefunded: { amount: localAmount.toNumber(), refundId: refund.id } }
        } else {
          depositMetadata = { depositKept: { amount: localAmount.toNumber(), reason: depositDecision.reason } }
        }
      }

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
            ...depositMetadata,
          },
        })
      )

      return { order: updated, storeId: order.storeId, alreadyCancelled: false as const, depositRefundId, depositAmount: localAmount.toNumber() }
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
      return { order, alreadyCancelled: true as const, depositRefundId: null, depositAmount: 0 }
    })

  // A cancelled order stops taking Mercado Pago payments (block 2, A5)
  if (!txResult.alreadyCancelled) await retireOrderMpPaymentLinksService(orderId)

  // Fire-and-forget activity log — only when the order was actually cancelled
  // now, by someone (its userId is a required FK; the system has no user)
  if (!txResult.alreadyCancelled && cancelledByUserId) {
    fireLog({
      userId: cancelledByUserId,
      storeId: txResult.storeId,
      action: ACTIVITY_ACTIONS.ORDER_CANCELLED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: `Order cancelled – reason: ${reasonCode ?? reasonText ?? 'unspecified'}`,
      detail: { key: 'orderCancelled', params: { reason: String(reasonCode ?? reasonText ?? '') } },
    })
  }

  // Same activity log a manual refund would leave — this one bypasses
  // createOrderRefundService (it runs inside the cancel's own lock instead),
  // so it doesn't get that service's own log for free.
  if (txResult.depositRefundId && cancelledByUserId) {
    fireLog({
      userId: cancelledByUserId,
      storeId: txResult.storeId,
      action: ACTIVITY_ACTIONS.ORDER_REFUNDED,
      entityType: ENTITY_TYPES.ORDER,
      entityId: orderId,
      details: `Order refunded – amount: ${txResult.depositAmount.toFixed(2)}`,
      detail: { key: 'orderRefunded', params: { amount: txResult.depositAmount.toFixed(2), currency: String(txResult.order.currency) } },
    })
  }

  return txResult.order
}
