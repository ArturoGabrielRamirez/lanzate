import type { PrismaTransactionClient } from '@/features/global/types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'

import type { PrismaClient } from '@prisma/client'

type Tx = PrismaTransactionClient | PrismaClient

/** Why access was pulled without anyone pressing "Revocar acceso". */
export type DigitalRevokeReason = 'CANCELLED' | 'REFUNDED'

/**
 * Revoke Digital Grants Data (sales-digital-delivery-plan.md, fase 5)
 *
 * Pulls download access when the money behind it is gone:
 * - `orderItemIds` given (lines given back in a refund): only those lines'
 *   permits;
 * - otherwise (the order cancelled, or fully refunded): every permit of the order.
 *
 * Then any released DIGITAL fulfillment (AVAILABLE/DELIVERED) touched by this,
 * with no live permit left, becomes CANCELLED/REVOKED — same end state as
 * "Revocar acceso", so it doesn't reopen with the order (M23) and doesn't keep
 * it open either (M29) — with a FULFILLMENT_UPDATED event saying why. A
 * fulfillment that still has a live line (a mixed refund of two e-books, one
 * given back) stays available for the other.
 *
 * Idempotent: already-revoked permits and fulfillments are left as they are.
 * Must run inside the transaction that cancelled or refunded.
 */
export async function revokeDigitalGrantsData(
  tx: Tx,
  input: { orderId: string; orderItemIds?: string[]; reason: DigitalRevokeReason; actorUserId: string | null },
): Promise<void> {
  const { orderId, orderItemIds, reason, actorUserId } = input
  if (orderItemIds && orderItemIds.length === 0) return

  const scope = {
    fulfillment: { orderId },
    ...(orderItemIds ? { orderItemId: { in: orderItemIds } } : {}),
  }
  const touched = await tx.digitalDownloadGrant.findMany({ where: { ...scope, revokedAt: null }, select: { fulfillmentId: true } })
  const fulfillmentIds = orderItemIds
    ? [...new Set(touched.map((grant) => grant.fulfillmentId))]
    : (
        await tx.orderFulfillment.findMany({
          where: { orderId, type: 'DIGITAL', digitalStatus: { in: ['AVAILABLE', 'DELIVERED'] } },
          select: { id: true },
        })
      ).map((fulfillment) => fulfillment.id)

  if (touched.length > 0) {
    await tx.digitalDownloadGrant.updateMany({ where: { ...scope, revokedAt: null }, data: { revokedAt: new Date() } })
  }

  for (const fulfillmentId of fulfillmentIds) {
    const stillLive = await tx.digitalDownloadGrant.count({ where: { fulfillmentId, revokedAt: null } })
    if (stillLive > 0) continue

    const fulfillment = await tx.orderFulfillment.findFirst({
      where: { id: fulfillmentId, orderId, type: 'DIGITAL', digitalStatus: { in: ['AVAILABLE', 'DELIVERED'] } },
      select: { status: true, digitalStatus: true },
    })
    if (!fulfillment) continue

    const moved = await tx.orderFulfillment.updateMany({
      where: { id: fulfillmentId, digitalStatus: fulfillment.digitalStatus },
      data: { status: 'CANCELLED', digitalStatus: 'REVOKED', cancelledAt: new Date() },
    })
    if (moved.count === 0) continue

    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: { fulfillmentStatus: fulfillment.status, subStatus: fulfillment.digitalStatus },
        to: { fulfillmentStatus: 'CANCELLED', subStatus: 'REVOKED' },
        metadata: { autoRevoked: reason },
      }),
    })
  }
}
