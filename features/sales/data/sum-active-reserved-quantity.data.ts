import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { LIVE_RESERVATION_SQL } from '@/features/sales/utils/active-reservation'

type Tx = PrismaTransactionClient | PrismaClient

export async function sumActiveReservedQuantity(
  tx: Tx,
  variantId: string,
  branchId: string
): Promise<number> {
  const rows = await tx.$queryRaw<{ reserved: bigint | number }[]>(
    Prisma.sql`SELECT COALESCE(SUM(quantity), 0) AS reserved FROM inventory_reservations WHERE variant_id = ${variantId} AND branch_id = ${branchId} AND ${LIVE_RESERVATION_SQL}`
  )

  const value = rows[0]?.reserved ?? 0
  return typeof value === 'bigint' ? Number(value) : Number(value)
}
