import type { Prisma } from '@prisma/client'

type RefundLike = { status: string; metadata: Prisma.JsonValue | unknown }

/**
 * A refund made in the MercadoPago panel that still has to say which products
 * came back (A1-MP, phase 3): the webhook recorded it (money only), it has no
 * lines and nobody reviewed it yet.
 */
export function isPanelRefundAwaitingItems(refund: RefundLike, itemsCount: number): boolean {
  const meta = refund.metadata as { source?: unknown; itemsReviewed?: unknown } | null
  return refund.status === 'SUCCEEDED' && meta?.source === 'mp_webhook' && meta.itemsReviewed !== true && itemsCount === 0
}
