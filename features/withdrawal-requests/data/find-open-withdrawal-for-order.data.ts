import { prisma } from '@/lib/prisma'

/** An open request of this buyer for this order, if any (the same buyer asking twice gets the same code). */
export async function findOpenWithdrawalForOrderData(orderId: string, customerEmail: string) {
  return prisma.withdrawalRequest.findFirst({
    where: {
      orderId,
      customerEmail: { equals: customerEmail, mode: 'insensitive' },
      status: { in: ['RECEIVED', 'IN_PROGRESS'] },
    },
    select: { id: true, code: true, isLate: true },
    orderBy: { createdAt: 'desc' },
  })
}
