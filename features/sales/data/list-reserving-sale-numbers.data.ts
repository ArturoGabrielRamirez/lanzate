import { Prisma } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { VariantBranchKey } from '@/features/sales/types/order-stock.types'
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key'

/**
 * Sale numbers of the other orders holding live reservations per variant ×
 * branch — the orders an offline replay left without their units (M6).
 */
export async function listReservingSaleNumbersData(
  tx: PrismaTransactionClient,
  pairs: VariantBranchKey[],
  excludeOrderId: string,
): Promise<Map<string, string[]>> {
  const byKey = new Map<string, string[]>()
  if (pairs.length === 0) return byKey

  const rows = await tx.$queryRaw<{ variant_id: string; branch_id: string; sale_number: number }[]>(Prisma.sql`
    SELECT r.variant_id, r.branch_id, o.sale_number
    FROM inventory_reservations r
    JOIN orders o ON o.id = r.order_id
    WHERE r.order_id <> ${excludeOrderId}
      AND (r.variant_id, r.branch_id) IN (${Prisma.join(pairs.map((p) => Prisma.sql`(${p.variantId}, ${p.branchId})`))})
      -- Live reservations only, as LIVE_RESERVATION_SQL (aliased here)
      AND r.status = 'ACTIVE' AND (r.expires_at IS NULL OR r.expires_at > NOW())
    ORDER BY o.sale_number
  `)
  for (const row of rows) {
    const key = variantBranchKey(row.variant_id, row.branch_id)
    byKey.set(key, [...(byKey.get(key) ?? []), String(row.sale_number)])
  }
  return byKey
}
