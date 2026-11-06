import type { BuyerStoreOrdersSummary } from '@/features/storefront/types/buyer-orders.types'
import { prisma } from '@/lib/prisma'

const RECENT_ORDERS_LIMIT = 3

/**
 * Fetch the buyer's order summary for a single store: how many orders
 * they've placed, how much they've spent, and their 3 most recent orders.
 *
 * Excludes CANCELLED orders from both the count and the sum — mirrors the
 * revenue convention in features/analytics/data/get-analytics-kpis.data.ts.
 *
 * @param userId  - Internal database user ID (not Supabase ID)
 * @param storeId - Store to scope the results to
 */
export async function getBuyerStoreOrdersSummaryData(
  userId: string,
  storeId: string
): Promise<BuyerStoreOrdersSummary> {
  // Online orders only — on a POS sale userId is the cashier, not a buyer
  const where = { userId, storeId, channel: 'STOREFRONT' as const, lifecycleStatus: { not: 'CANCELLED' as const } }

  const [aggregate, recentOrders] = await Promise.all([
    prisma.order.aggregate({
      where,
      _count: { id: true },
      _sum: { total: true },
    }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: RECENT_ORDERS_LIMIT,
      select: {
        id: true,
        saleNumber: true,
        createdAt: true,
        total: true,
        currency: true,
        lifecycleStatus: true,
        branch: {
          select: { phone: true, name: true },
        },
      },
    }),
  ])

  return {
    orderCount: aggregate._count.id,
    totalSpent: aggregate._sum.total?.toNumber() ?? 0,
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      saleNumber: o.saleNumber,
      createdAt: o.createdAt.toISOString(),
      total: o.total.toNumber(),
      currency: o.currency,
      lifecycleStatus: o.lifecycleStatus,
      // The summary leaves cancelled orders out, so none of these expired unpaid
      expiredUnpaid: false,
      branch: {
        phone: o.branch.phone ?? null,
        name: o.branch.name,
      },
    })),
  }
}
