import { STOCK_TRANSACTION_OPTIONS } from '@/features/global/constants/transaction.constants'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { insertOrderEventData } from '@/features/sales/data/insert-order-event.data'
import { lockOrderForUpdateData } from '@/features/sales/data/lock-order-for-update.data'
import type { RevokeDigitalAccessInput } from '@/features/sales/types/order-management.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

/**
 * Revoke Digital Access Service (M29 resto, opción b)
 *
 * "Revocar acceso": pulls access from a digital fulfillment already
 * AVAILABLE or DELIVERED. Making a digital fulfillment available is itself
 * its terminal step (status COMPLETED, fulfillment-transitions.ts), so this
 * can't go through resolveFulfillmentTransition/updateOrderFulfillmentService
 * — OPEN_STATUSES there rejects any move on a COMPLETED fulfillment. Same
 * shape as undoOrderHandoverService (candado + its own path around that
 * guard), but a different business decision: revoking does NOT reopen the
 * order. Pulling access after the sale is a standalone control action on the
 * product, not an undo of a mistake — the order was fulfilled and completed
 * when it was made available; if the store also wants the money back, that's
 * A1-MP's refund flow, not this. Same spirit reopen-cancelled-order.service.ts
 * already uses for a revoked/expired digital fulfillment: it doesn't come
 * back with the rest of the order (M23).
 *
 * Doesn't touch stock (digital fulfillments never have any) or payments —
 * deliberately not calling maybeCompleteOrderLifecycle either: that function
 * only moves OPEN → COMPLETED, never back, so it would be harmless to call,
 * but not calling it is the more literal way to keep "revoking doesn't touch
 * the order's lifecycle" true without depending on that one-way guarantee.
 */
export async function revokeDigitalAccessService(input: RevokeDigitalAccessInput): Promise<void> {
  const { orderId, fulfillmentId, actorUserId } = input

  await prisma.$transaction(async (tx) => {
    await lockOrderForUpdateData(tx, orderId)

    const fulfillment = await tx.orderFulfillment.findFirst({
      where: { id: fulfillmentId, orderId },
      select: { type: true, status: true, digitalStatus: true },
    })
    if (!fulfillment) throw new PosOrderError(ORDER_ERROR_MESSAGES.NOT_FOUND)
    if (
      fulfillment.type !== 'DIGITAL' ||
      (fulfillment.digitalStatus !== 'AVAILABLE' && fulfillment.digitalStatus !== 'DELIVERED')
    ) {
      throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_TRANSITION_NOT_ALLOWED)
    }

    // Matches the sub-status it was read in — two revokes at once, only the first moves it
    const moved = await tx.orderFulfillment.updateMany({
      where: { id: fulfillmentId, orderId, digitalStatus: fulfillment.digitalStatus },
      data: { status: 'CANCELLED', digitalStatus: 'REVOKED', cancelledAt: new Date() },
    })
    if (moved.count === 0) throw new PosOrderError(ORDER_ERROR_MESSAGES.FULFILLMENT_CHANGED)

    // Its download links stop working too (sales-digital-delivery-plan.md, fase 5)
    await tx.digitalDownloadGrant.updateMany({ where: { fulfillmentId, revokedAt: null }, data: { revokedAt: new Date() } })

    await insertOrderEventData(tx, createOrderEventData(orderId, actorUserId, {
      eventType: 'FULFILLMENT_UPDATED',
      from: { fulfillmentStatus: fulfillment.status, subStatus: fulfillment.digitalStatus },
      to: { fulfillmentStatus: 'CANCELLED', subStatus: 'REVOKED' },
    }))
  }, STOCK_TRANSACTION_OPTIONS)
}
