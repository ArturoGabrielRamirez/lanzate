import type { PrismaTransactionClient } from '@/features/global/types'

import type { OrderPaymentStatus } from '@prisma/client'


/**
 * Maybe Complete Order Lifecycle
 *
 * Sets lifecycleStatus=COMPLETED if:
 * - paymentStatus is in a terminal paid state (PAID, PARTIALLY_REFUNDED, REFUNDED)
 * - all fulfillments have status=COMPLETED
 *
 * Idempotent — safe to call multiple times.
 */
export async function maybeCompleteOrderLifecycle(
  tx: PrismaTransactionClient,
  orderId: string
): Promise<void> {
  const TERMINAL_PAYMENT_STATUSES: OrderPaymentStatus[] = [
    'PAID',
    'PARTIALLY_REFUNDED',
    'REFUNDED',
  ]

  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      paymentStatus: true,
      lifecycleStatus: true,
      fulfillments: { select: { status: true } },
    },
  })

  if (!order) return
  if (order.lifecycleStatus === 'CANCELLED') return
  if (!TERMINAL_PAYMENT_STATUSES.includes(order.paymentStatus)) return
  if (order.fulfillments.some((f) => f.status !== 'COMPLETED')) return

  await tx.order.updateMany({
    where: { id: orderId, lifecycleStatus: 'OPEN' },
    data: { lifecycleStatus: 'COMPLETED', completedAt: new Date() },
  })
}
