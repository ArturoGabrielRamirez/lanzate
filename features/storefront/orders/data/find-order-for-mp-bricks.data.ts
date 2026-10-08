import { prisma } from '@/lib/prisma'

export async function findOrderForMpBricksData(orderId: string) {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: { store: { select: { name: true, ownerId: true } } },
  })
}
