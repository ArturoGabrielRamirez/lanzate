import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

type Tx = PrismaTransactionClient | PrismaClient

export async function releaseOrderReservations(tx: Tx, orderId: string): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`UPDATE inventory_reservations SET status = 'RELEASED', released_at = NOW() WHERE order_id = ${orderId} AND status = 'ACTIVE'`
  )
}
