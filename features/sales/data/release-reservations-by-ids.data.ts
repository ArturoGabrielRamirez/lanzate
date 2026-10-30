import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'

/** Releases ACTIVE reservations by id (e.g. expired ones found while charging an order, block 3). */
export async function releaseReservationsByIdsData(tx: PrismaTransactionClient, ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await tx.$executeRaw(
    Prisma.sql`UPDATE inventory_reservations SET status = 'RELEASED', released_at = NOW() WHERE id IN (${Prisma.join(ids)}) AND status = 'ACTIVE'`,
  )
}
