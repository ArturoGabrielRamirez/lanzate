import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

type Tx = PrismaTransactionClient | PrismaClient

export async function consumeReservationById(tx: Tx, id: string): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`UPDATE inventory_reservations SET status = 'CONSUMED', consumed_at = NOW() WHERE id = ${id} AND status = 'ACTIVE'`
  )
}
