import { Prisma } from '@prisma/client'

import { getUnsellableBatchQuantitiesByBranchData } from '@/features/product-expiry/data/get-unsellable-batch-quantities-by-branch.data'
import { LIVE_RESERVATION_SQL } from '@/features/sales/utils/active-reservation'
import type { StorefrontAvailabilityMap } from '@/features/storefront/types/storefront-availability.types'
import {
  aggregateStorefrontAvailability,
  type StorefrontAvailabilityBranchRow,
} from '@/features/storefront/utils/aggregate-storefront-availability'
import { prisma } from '@/lib/prisma'

/**
 * Get Storefront Availability Data
 *
 * The online availability of many variants of one store, in a few queries
 * (M25): the grid, the product page and "Add to cart" all read this, so they
 * agree with each other and with the checkout. Per branch it's the same rule
 * as computeAvailableQuantity — stock minus live reservations, held lots and
 * expired lots — over the store's active branches that take orders (pickup or
 * delivery). Variants of another store are left out.
 *
 * Display only: the order re-checks its branch under lock.
 */
export async function getStorefrontAvailabilityData(
  variantIds: string[],
  storeId: string,
): Promise<StorefrontAvailabilityMap> {
  const ids = Array.from(new Set(variantIds))
  if (ids.length === 0) return {}

  const [variants, branches] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: ids }, product: { storeId } },
      select: { id: true, trackInventory: true, product: { select: { trackInventory: true, tracksExpiry: true, isDigital: true } } },
    }),
    prisma.branch.findMany({
      where: { storeId, deletedAt: null, OR: [{ supportsPickup: true }, { supportsDelivery: true }] },
      select: { id: true },
    }),
  ])

  const variantIdsInStore = variants.map((v) => v.id)
  const branchIds = branches.map((b) => b.id)
  if (variantIdsInStore.length === 0) return {}

  const expiryIds = variants.filter((v) => v.product.tracksExpiry).map((v) => v.id)
  const [inventory, reservations, lots] = branchIds.length === 0
    ? [[], [], new Map<string, { held: number; expired: number }>()]
    : await Promise.all([
        prisma.variantInventory.findMany({
          where: { variantId: { in: variantIdsInStore }, branchId: { in: branchIds } },
          select: { variantId: true, branchId: true, quantity: true, lowStockThreshold: true },
        }),
        prisma.$queryRaw<{ variant_id: string; branch_id: string; reserved: bigint | number }[]>(
          Prisma.sql`SELECT variant_id, branch_id, COALESCE(SUM(quantity), 0) AS reserved FROM inventory_reservations
                     WHERE variant_id IN (${Prisma.join(variantIdsInStore)}) AND branch_id IN (${Prisma.join(branchIds)})
                       AND ${LIVE_RESERVATION_SQL}
                     GROUP BY variant_id, branch_id`
        ),
        getUnsellableBatchQuantitiesByBranchData(expiryIds, branchIds),
      ])

  const reservedByKey = new Map(reservations.map((row) => [`${row.variant_id}:${row.branch_id}`, Number(row.reserved)]))
  const rowsByVariant = new Map<string, StorefrontAvailabilityBranchRow[]>()
  for (const row of inventory) {
    const key = `${row.variantId}:${row.branchId}`
    const rows = rowsByVariant.get(row.variantId) ?? []
    rows.push({
      stock: row.quantity,
      reserved: reservedByKey.get(key) ?? 0,
      held: lots.get(key)?.held ?? 0,
      expired: lots.get(key)?.expired ?? 0,
      lowStockThreshold: row.lowStockThreshold,
    })
    rowsByVariant.set(row.variantId, rows)
  }

  const result: StorefrontAvailabilityMap = {}
  for (const variant of variants) {
    const tracked = variant.product.trackInventory && variant.trackInventory
    const availability = aggregateStorefrontAvailability(tracked, rowsByVariant.get(variant.id) ?? [])
    // A digital product is sold one at a time and isn't shipped (fase 6 of sales-digital-delivery-plan.md)
    result[variant.id] = variant.product.isDigital ? { ...availability, isDigital: true } : availability
  }
  return result
}
