import type { ClaimableOrder } from '@/features/auth/types'
import { prisma } from '@/lib/prisma'

/**
 * Fetch all anonymous orders associated with a given email.
 *
 * Returns orders where userId IS NULL and customerEmail matches,
 * ordered by createdAt descending. Serializes Decimal and Date fields
 * before returning so the result is safe to pass to client components.
 *
 * @param email - The authenticated user's email address
 * @param storeId - Optional store scope (used by the storefront's own
 *   my-orders page, which only cares about claimable orders in that store)
 * @returns Array of claimable orders with store and branch names
 */
export async function getClaimableOrdersByEmailData(
  email: string,
  storeId?: string
): Promise<ClaimableOrder[]> {
  const orders = await prisma.order.findMany({
    where: { userId: null, customerEmail: email, ...(storeId ? { storeId } : {}) },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      saleNumber: true,
      createdAt: true,
      total: true,
      currency: true,
      _count: { select: { items: true } },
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
    itemCount: o._count.items,
    store: { name: o.store.name },
    branch: { name: o.branch.name },
  }))
}
