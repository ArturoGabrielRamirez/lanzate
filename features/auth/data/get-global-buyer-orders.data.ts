import { prisma } from '@/lib/prisma'
import type { GlobalBuyerOrder } from '@/features/auth/types'

/**
 * Fetch all orders for an authenticated buyer across all stores.
 *
 * Unlike getBuyerOrdersData, this query is not scoped to a single store
 * and includes store.name so the buyer can identify each order's merchant.
 * Ordered by createdAt descending (most recent first).
 *
 * @param userId - Internal database user ID
 * @returns Serialized cross-store order list
 */
export async function getGlobalBuyerOrdersData(userId: string): Promise<GlobalBuyerOrder[]> {
  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      saleNumber: true,
      createdAt: true,
      total: true,
      currency: true,
      lifecycleStatus: true,
      store: {
        select: { name: true },
      },
      branch: {
        select: { name: true },
      },
    },
  })

  return orders.map((o) => ({
    id: o.id,
    saleNumber: o.saleNumber,
    createdAt: o.createdAt.toISOString(),
    total: o.total.toNumber(),
    currency: o.currency,
    lifecycleStatus: o.lifecycleStatus,
    store: { name: o.store.name },
    branch: { name: o.branch.name },
  }))
}
