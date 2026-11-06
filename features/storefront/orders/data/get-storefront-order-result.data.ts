import type { CreateStorefrontOrderResult } from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

/**
 * Fetch an existing STOREFRONT order by storeId + clientReferenceId.
 * Returns null if not found.
 * Used by the service layer for idempotency — if the client retries the request
 * with the same clientReferenceId, we return the original result instead of
 * creating a duplicate order. Marked `replayed`, so the actions don't notify
 * the store again (M30).
 */
export async function getStorefrontOrderResultData(
  storeId: string,
  clientReferenceId: string
): Promise<CreateStorefrontOrderResult | null> {
  const order = await prisma.order.findFirst({
    where: { storeId, channel: 'STOREFRONT', clientReferenceId },
  })

  if (!order) return null

  return {
    orderId: order.id,
    saleNumber: order.saleNumber,
    total: order.total.toNumber(),
    createdAt: order.createdAt.toISOString(),
    lifecycleStatus: order.lifecycleStatus,
    paymentStatus: order.paymentStatus,
    replayed: true,
  }
}
