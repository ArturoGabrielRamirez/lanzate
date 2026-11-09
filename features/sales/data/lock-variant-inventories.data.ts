import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { VariantBranchKey } from '@/features/sales/types/order-stock.types'
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key'

type Tx = PrismaTransactionClient | PrismaClient

/**
 * Locks the variant_inventory rows of several variant × branch pairs FOR UPDATE
 * and reads their quantity, in ONE round trip (audit A3: it used to be a lock
 * plus a read per cart line).
 *
 * Rows are locked in (variant_id, branch_id) order — Postgres applies FOR
 * UPDATE after the ORDER BY — the same order every other stock writer uses,
 * so two sales sharing variants can't deadlock. A pair without a row has
 * nothing to lock and reads as 0, exactly like the per-line version.
 *
 * Callers take the branches first (lockBranchesForStockData): the full order
 * for stock writers is branch → product → variant → stock rows → lots, see
 * features/stores/data/lock-branches-for-stock.data.ts.
 */
export async function lockVariantInventoriesData(tx: Tx, pairs: VariantBranchKey[]): Promise<Map<string, number>> {
  const quantities = new Map<string, number>()
  if (pairs.length === 0) return quantities

  const rows = await tx.$queryRaw<{ variant_id: string; branch_id: string; quantity: number }[]>(Prisma.sql`
    SELECT variant_id, branch_id, quantity
    FROM variant_inventory
    WHERE (variant_id, branch_id) IN (${Prisma.join(pairs.map((p) => Prisma.sql`(${p.variantId}, ${p.branchId})`))})
    ORDER BY variant_id, branch_id
    FOR UPDATE
  `)
  for (const row of rows) quantities.set(variantBranchKey(row.variant_id, row.branch_id), Number(row.quantity))
  return quantities
}
