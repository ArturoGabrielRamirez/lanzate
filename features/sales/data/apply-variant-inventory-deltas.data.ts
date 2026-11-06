import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { VariantBranchKey } from '@/features/sales/types/order-stock.types'
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key'

type Tx = PrismaTransactionClient | PrismaClient

/**
 * Adds a signed `delta` to each variant × branch stock row in one UPDATE
 * (audit A3) — negative for a sale, positive for a restock. Deltas for the
 * same pair are summed first. The rows must already exist and be locked
 * (lockVariantInventoriesData).
 */
export async function applyVariantInventoryDeltasData(
  tx: Tx,
  rows: (VariantBranchKey & { delta: number })[],
): Promise<void> {
  const byKey = new Map<string, VariantBranchKey & { delta: number }>()
  for (const row of rows) {
    const key = variantBranchKey(row.variantId, row.branchId)
    const entry = byKey.get(key) ?? { variantId: row.variantId, branchId: row.branchId, delta: 0 }
    entry.delta += row.delta
    byKey.set(key, entry)
  }
  const changes = Array.from(byKey.values()).filter((change) => change.delta !== 0)
  if (changes.length === 0) return

  await tx.$executeRaw(Prisma.sql`
    UPDATE variant_inventory AS vi
    SET quantity = vi.quantity + d.delta, updated_at = NOW()
    FROM (VALUES ${Prisma.join(changes.map((c) => Prisma.sql`(${c.variantId}::text, ${c.branchId}::text, ${c.delta}::int)`))})
      AS d(variant_id, branch_id, delta)
    WHERE vi.variant_id = d.variant_id AND vi.branch_id = d.branch_id
  `)
}
