import type { WithdrawalOrderMatch } from '@/features/withdrawal-requests/types/withdrawal-request.types'
import { prisma } from '@/lib/prisma'

/**
 * The order a buyer pointed at, only if it belongs to this store. The reference
 * is a sale number ("123" or "#123") or an order id; anything else matches nothing.
 */
export async function findOrderForWithdrawalData(storeId: string, reference: string): Promise<WithdrawalOrderMatch | null> {
  const cleaned = reference.trim().replace(/^#/, '')
  if (!cleaned) return null

  const isSaleNumber = /^\d{1,9}$/.test(cleaned)
  const order = await prisma.order.findFirst({
    where: isSaleNumber ? { storeId, saleNumber: Number(cleaned) } : { storeId, id: cleaned },
    select: { id: true, saleNumber: true, customerEmail: true, paymentStatus: true, createdAt: true, completedAt: true },
  })
  if (!order) return null

  return { id: order.id, saleNumber: order.saleNumber, customerEmail: order.customerEmail, paymentStatus: order.paymentStatus, referenceDate: order.completedAt ?? order.createdAt }
}
