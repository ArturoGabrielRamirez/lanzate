import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

type Tx = PrismaTransactionClient | PrismaClient

/** Marks several ACTIVE reservations CONSUMED in one statement (audit A3). */
export async function consumeReservationsByIdsData(tx: Tx, ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await tx.$executeRaw(
    Prisma.sql`UPDATE inventory_reservations SET status = 'CONSUMED', consumed_at = NOW() WHERE id IN (${Prisma.join(ids)}) AND status = 'ACTIVE'`
  )
}
