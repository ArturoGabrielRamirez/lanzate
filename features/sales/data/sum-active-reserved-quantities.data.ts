import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { VariantBranchKey } from '@/features/sales/types/order-stock.types'
import { LIVE_RESERVATION_SQL } from '@/features/sales/utils/active-reservation'
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key'

type Tx = PrismaTransactionClient | PrismaClient

/** Units held by live reservations (ACTIVE, not expired) per variant × branch, for several pairs in one query (audit A3). */
export async function sumActiveReservedQuantitiesData(tx: Tx, pairs: VariantBranchKey[]): Promise<Map<string, number>> {
  const reserved = new Map<string, number>()
  if (pairs.length === 0) return reserved

  const rows = await tx.$queryRaw<{ variant_id: string; branch_id: string; reserved: bigint | number }[]>(Prisma.sql`
    SELECT variant_id, branch_id, COALESCE(SUM(quantity), 0) AS reserved
    FROM inventory_reservations
    WHERE ${LIVE_RESERVATION_SQL}
      AND (variant_id, branch_id) IN (${Prisma.join(pairs.map((p) => Prisma.sql`(${p.variantId}, ${p.branchId})`))})
    GROUP BY variant_id, branch_id
  `)
  for (const row of rows) reserved.set(variantBranchKey(row.variant_id, row.branch_id), Number(row.reserved))
  return reserved
}
