import type { PosOrderResult } from '@/features/sales/types'
import { prisma } from '@/lib/prisma'

/**
 * Fetch an existing POS order by clientReferenceId and return it as PosOrderResult.
 * Returns null if not found. Marked `replayed`: the caller must not repeat what
 * follows a new sale (notification, activity log, alias snapshot — M30).
 */
export async function getPosOrderResultData(
  storeId: string,
  clientReferenceId: string
): Promise<PosOrderResult | null> {
  const order = await prisma.order.findFirst({
    where: { storeId, channel: 'POS', clientReferenceId },
    include: { items: true },
  })

  if (!order) return null

  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)

  return {
    orderId: order.id,
    saleNumber: order.saleNumber,
    total: order.total.toNumber(),
    itemCount,
    createdAt: order.createdAt.toISOString(),
    lifecycleStatus: order.lifecycleStatus,
    paymentStatus: order.paymentStatus,
    replayed: true,
  }
}
