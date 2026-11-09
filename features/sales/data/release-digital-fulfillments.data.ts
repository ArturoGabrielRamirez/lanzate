import type { PrismaTransactionClient } from '@/features/global/types'
import { createDigitalGrantsData } from '@/features/sales/data/create-digital-grants.data'
import { maybeCompleteOrderLifecycle } from '@/features/sales/data/maybe-complete-order-lifecycle.data'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'

/**
 * Release Digital Fulfillments Data (sales-digital-delivery-plan.md, fase 3)
 *
 * When an order is charged in full, its digital products are handed over on
 * their own: every DIGITAL fulfillment still PENDING becomes AVAILABLE — its
 * terminal step, status COMPLETED, same as "Hacer disponible" (M29 resto) —
 * gets one download permit per line, and leaves a FULFILLMENT_UPDATED event
 * marked autoReleased. There's nothing for anyone to prepare, and D9's
 * "charged first" rule is already met. Then the order may complete.
 *
 * Called by recalculateOrderPaymentStatus every time it lands on PAID — the
 * only place an order becomes paid — so no payment path is left out. A
 * cancelled order releases nothing, and each fulfillment only moves if it's
 * still where it was read, so calling it again is harmless.
 *
 * The email with the links goes after the commit (sendDigitalDownloadEmailService).
 *
 * @returns the ids of the fulfillments released now
 */
export async function releaseDigitalFulfillmentsData(
  tx: PrismaTransactionClient,
  orderId: string,
  actorUserId: string | null,
): Promise<string[]> {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { lifecycleStatus: true, paymentStatus: true } })
  if (!order || order.lifecycleStatus === 'CANCELLED' || order.paymentStatus !== 'PAID') return []

  const pending = await tx.orderFulfillment.findMany({
    where: { orderId, type: 'DIGITAL', digitalStatus: 'PENDING', status: { notIn: ['COMPLETED', 'CANCELLED'] } },
    select: { id: true, status: true },
  })

  const released: string[] = []
  for (const fulfillment of pending) {
    const moved = await tx.orderFulfillment.updateMany({
      where: { id: fulfillment.id, orderId, status: fulfillment.status, digitalStatus: 'PENDING' },
      data: { status: 'COMPLETED', digitalStatus: 'AVAILABLE', completedAt: new Date() },
    })
    if (moved.count === 0) continue

    await createDigitalGrantsData(tx, fulfillment.id)
    await tx.orderEvent.create({
      data: createOrderEventData(orderId, actorUserId, {
        eventType: 'FULFILLMENT_UPDATED',
        from: { fulfillmentStatus: fulfillment.status, subStatus: 'PENDING' },
        to: { fulfillmentStatus: 'COMPLETED', subStatus: 'AVAILABLE' },
        metadata: { autoReleased: true },
      }),
    })
    released.push(fulfillment.id)
  }

  if (released.length > 0) await maybeCompleteOrderLifecycle(tx, orderId)
  return released
}
