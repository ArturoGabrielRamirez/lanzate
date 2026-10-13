import { prisma } from '@/lib/prisma'

import type { Order, Store } from '@prisma/client'

export async function findOrderForCheckoutData(
  orderId: string,
  userId: string
): Promise<(Order & { store: Pick<Store, 'name' | 'ownerId'> }) | null> {
  return prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { store: { select: { name: true, ownerId: true } } },
  })
}
