import type { GlobalBuyerOrder, PaginatedGlobalOrders } from '@/features/auth/types'
import { prisma } from '@/lib/prisma'

/**
 * Fetch a paginated slice of orders for an authenticated buyer across all stores.
 *
 * Sorted by updatedAt descending so recently-claimed orders surface at the top.
 * Includes store.name and branch.name so the buyer can identify each merchant.
 *
 * @param userId   - Internal database user ID
 * @param page     - 1-based page number
 * @param pageSize - Number of orders per page
 */
export async function getGlobalBuyerOrdersData(
  userId: string,
  page: number,
  pageSize: number,
): Promise<PaginatedGlobalOrders> {
  const [orders, total] = await prisma.$transaction([
    prisma.order.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        saleNumber: true,
        createdAt: true,
        updatedAt: true,
        total: true,
        currency: true,
        lifecycleStatus: true,
        _count: { select: { items: true } },
        store: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
    prisma.order.count({ where: { userId } }),
  ])

  return {
    orders: orders.map((o) => ({
      id: o.id,
      saleNumber: o.saleNumber,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      total: o.total.toNumber(),
      currency: o.currency,
      lifecycleStatus: o.lifecycleStatus,
      itemCount: o._count.items,
      store: { name: o.store.name },
      branch: { name: o.branch.name },
    })),
    total,
  }
}
