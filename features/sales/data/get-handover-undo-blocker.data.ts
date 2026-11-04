import type { PrismaTransactionClient } from '@/features/global/types'

const UNDO_WINDOW_MS = 48 * 3600_000

export type HandoverUndoBlocker = 'NOT_COMPLETED' | 'WINDOW_EXPIRED'

/**
 * Get Handover Undo Blocker Data (M29 resto)
 *
 * Why a "retirado"/"entregado" fulfillment can't go back to the step before
 * it, or null if it can. Only a COMPLETED fulfillment qualifies — and only
 * within 48h of `completedAt` (set the instant it became PICKED_UP/DELIVERED,
 * update-order-fulfillment.data.ts): the window exists because the buyer may
 * already have gotten the "entregado" notice, and reopening an old order
 * disturbs periods already closed.
 *
 * DIGITAL never qualifies, even once it's COMPLETED (M29 resto, opción b:
 * making a digital product available is its own terminal step, not a
 * handover). It has its own "undo" — revokeDigitalAccessService — which
 * doesn't reopen the order. Without this check, undoOrderHandoverService's
 * `isPickup ? ... : delivery` fallback would treat any non-PICKUP fulfillment
 * as a delivery and write deliveryStatus on a digital one.
 */
export async function getHandoverUndoBlockerData(
  tx: PrismaTransactionClient,
  orderId: string,
  fulfillmentId: string,
  now: Date = new Date(),
): Promise<HandoverUndoBlocker | null> {
  const fulfillment = await tx.orderFulfillment.findFirst({
    where: { id: fulfillmentId, orderId },
    select: { type: true, status: true, completedAt: true },
  })
  if (
    !fulfillment ||
    fulfillment.type === 'DIGITAL' ||
    fulfillment.status !== 'COMPLETED' ||
    !fulfillment.completedAt
  ) {
    return 'NOT_COMPLETED'
  }
  if (now.getTime() - fulfillment.completedAt.getTime() > UNDO_WINDOW_MS) return 'WINDOW_EXPIRED'
  return null
}
