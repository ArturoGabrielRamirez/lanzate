import { STOREFRONT_PAGE_SIZE } from '@/features/storefront/constants/pagination.constants'
import type { BuyerOrdersResult } from '@/features/storefront/types/buyer-orders.types'
import { prisma } from '@/lib/prisma'

/**
 * Fetch paginated online orders for an authenticated buyer scoped to a single store.
 * POS sales are left out: their userId is the cashier, not a buyer.
 *
 * @param userId  - Internal database user ID (not Supabase ID)
 * @param storeId - Store to scope the results to
 * @param page    - 1-indexed page number (skip = (page - 1) * PAGE_SIZE)
 * @returns Paginated order slice and the full count for "Cargar más" logic
 */
export async function getBuyerOrdersData(
  userId: string,
  storeId: string,
  page: number
): Promise<BuyerOrdersResult> {
  const where = { userId, storeId, channel: 'STOREFRONT' as const }
  const skip = (page - 1) * STOREFRONT_PAGE_SIZE

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: STOREFRONT_PAGE_SIZE,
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
    prisma.order.count({ where }),
  ])

  return {
    orders: orders.map((o) => ({
      id: o.id,
      saleNumber: o.saleNumber,
      createdAt: o.createdAt.toISOString(),
      total: o.total.toNumber(),
      currency: o.currency,
      lifecycleStatus: o.lifecycleStatus,
      branch: {
        phone: o.branch.phone ?? null,
        name: o.branch.name,
      },
    })),
    total,
  }
}
