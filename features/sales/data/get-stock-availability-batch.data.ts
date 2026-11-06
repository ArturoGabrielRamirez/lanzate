import { Prisma } from '@prisma/client'

import { getUnsellableBatchQuantitiesData } from '@/features/product-expiry/data/get-unsellable-batch-quantities.data'
import { computeSellableStock } from '@/features/product-expiry/utils/plan-batch-movements'
import { isStockTracked } from '@/features/products/utils/is-stock-tracked'
import type { PosStockAvailability } from '@/features/sales/types/order-stock.types'
import { LIVE_RESERVATION_SQL } from '@/features/sales/utils/active-reservation'
import { prisma } from '@/lib/prisma'

/**
 * Get Stock Availability Batch Data
 *
 * What the POS can sell of each variant at a branch, in a few queries: stock
 * minus other orders' reservations, minus held lots, with expired units apart
 * (sellable only with the cashier's confirmation). Same rule as
 * computeAvailableQuantity / deductOrderStockData (point 11) — display only,
 * the sale re-checks under lock.
 */
export async function getStockAvailabilityBatchData(
  variantIds: string[],
  branchId: string
): Promise<Record<string, PosStockAvailability>> {
  const ids = Array.from(new Set(variantIds))
  if (ids.length === 0) return {}

  const [variants, inventory, reservations] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: ids } },
      select: { id: true, trackInventory: true, product: { select: { trackInventory: true, tracksExpiry: true } } },
    }),
    prisma.variantInventory.findMany({
      where: { variantId: { in: ids }, branchId },
      select: { variantId: true, quantity: true },
    }),
    prisma.$queryRaw<{ variant_id: string; reserved: bigint | number }[]>(
      Prisma.sql`SELECT variant_id, COALESCE(SUM(quantity), 0) AS reserved FROM inventory_reservations
                 WHERE variant_id IN (${Prisma.join(ids)}) AND branch_id = ${branchId} AND ${LIVE_RESERVATION_SQL}
                 GROUP BY variant_id`
    ),
  ])

  const expiryIds = variants.filter((v) => v.product.tracksExpiry).map((v) => v.id)
  const lots = await getUnsellableBatchQuantitiesData(expiryIds, branchId)
  const stockById = new Map(inventory.map((row) => [row.variantId, row.quantity]))
  const reservedById = new Map(reservations.map((row) => [row.variant_id, Number(row.reserved)]))

  const result: Record<string, PosStockAvailability> = {}
  for (const variant of variants) {
    const stock = stockById.get(variant.id) ?? 0
    const reserved = reservedById.get(variant.id) ?? 0
    const tracked = isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory })
    const unsellable = lots.get(variant.id)
    const sellable = computeSellableStock({ stock, reserved, held: unsellable?.held ?? 0, expired: unsellable?.expired ?? 0 })
    result[variant.id] = { tracked, stock, reserved, ...sellable }
  }
  return result
}
