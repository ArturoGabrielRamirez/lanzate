import type { PrismaTransactionClient } from '@/features/global/types'

import type { DigitalStatus, FulfillmentStatus, FulfillmentType, OrderPaymentStatus } from '@prisma/client'


/**
 * A digital fulfillment is the only kind whose fulfillment can be cancelled
 * without the whole order being cancelled — "Revocar acceso"
 * (revoke-digital-access.service.ts, M29 resto opción b) moves it straight to
 * CANCELLED/REVOKED without touching the order. reopen-cancelled-order.service.ts
 * already treats a revoked/expired digital fulfillment as a standalone
 * terminal state that doesn't reopen with the rest of the order (M23); this is
 * the same idea one step further: it doesn't keep the order open forever
 * either, if revoked before the order's other fulfillments finish.
 */
const DIGITAL_DONE_SUB_STATUSES: DigitalStatus[] = ['REVOKED', 'EXPIRED']

function isFulfillmentDone(f: { status: FulfillmentStatus; type: FulfillmentType; digitalStatus: DigitalStatus | null }): boolean {
  if (f.status === 'COMPLETED') return true
  return f.type === 'DIGITAL' && f.status === 'CANCELLED' && !!f.digitalStatus && DIGITAL_DONE_SUB_STATUSES.includes(f.digitalStatus)
}

/**
 * Maybe Complete Order Lifecycle
 *
 * Sets lifecycleStatus=COMPLETED if:
 * - paymentStatus is in a terminal paid state (PAID, PARTIALLY_REFUNDED, REFUNDED)
 * - all fulfillments have status=COMPLETED (or are a digital fulfillment
 *   revoked/expired — M29 resto, see isFulfillmentDone above)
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
      fulfillments: { select: { status: true, type: true, digitalStatus: true } },
    },
  })

  if (!order) return
  if (order.lifecycleStatus === 'CANCELLED') return
  if (!TERMINAL_PAYMENT_STATUSES.includes(order.paymentStatus)) return
  if (order.fulfillments.some((f) => !isFulfillmentDone(f))) return

  await tx.order.updateMany({
    where: { id: orderId, lifecycleStatus: 'OPEN' },
    data: { lifecycleStatus: 'COMPLETED', completedAt: new Date() },
  })
}
