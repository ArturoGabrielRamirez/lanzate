import type { WithdrawalOrderMatch } from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { prisma } from '@/lib/prisma'

/**
 * The buyer's online order of this store by email, only when there is exactly
 * one since `since` (quotes, cancelled and unpaid orders do not count, and
 * neither do in-person POS sales: the right is for distance sales). With none or several
 * it returns null instead of guessing.
 */
export async function findOnlineOrderByEmailForWithdrawalData(storeId: string, customerEmail: string, since: Date): Promise<WithdrawalOrderMatch | null> {
  const orders = await prisma.order.findMany({
    where: {
      storeId,
      channel: 'STOREFRONT',
      customerEmail: { equals: customerEmail, mode: 'insensitive' },
      lifecycleStatus: { notIn: ['QUOTE', 'CANCELLED'] },
      // Nothing paid, nothing to give back: that is a cancellation, not a withdrawal
      paymentStatus: { not: 'UNPAID' },
      createdAt: { gte: since },
    },
    select: { id: true, saleNumber: true, customerEmail: true, paymentStatus: true, createdAt: true, completedAt: true },
    orderBy: { createdAt: 'desc' },
    take: 2,
  })
  if (orders.length !== 1) return null

  const [order] = orders
  return { id: order.id, saleNumber: order.saleNumber, customerEmail: order.customerEmail, paymentStatus: order.paymentStatus, referenceDate: order.completedAt ?? order.createdAt }
}
