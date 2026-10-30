import type { PrismaTransactionClient } from '@/features/global/types'
import type { OrderReservationDeadline } from '@/features/sales/types/order-stock.types'
import { prisma } from '@/lib/prisma'

import type { PrismaClient } from '@prisma/client'

/**
 * Until when an order's stock is held (block 3): the earliest deadline among
 * its ACTIVE reservations — they share one, set when the order was placed or
 * extended. null when nothing expires (POS seña, or no tracked products).
 */
export async function getOrderReservationDeadlineData(
  orderId: string,
  now = new Date(),
  tx: PrismaTransactionClient | PrismaClient = prisma,
): Promise<OrderReservationDeadline> {
  const row = await tx.inventoryReservation.findFirst({
    where: { orderId, status: 'ACTIVE', expiresAt: { not: null } },
    orderBy: { expiresAt: 'asc' },
    select: { expiresAt: true },
  })
  const expiresAt = row?.expiresAt ?? null
  return { expiresAt, expired: expiresAt !== null && expiresAt.getTime() <= now.getTime() }
}
