import { computeSellableStock } from '@/features/product-expiry/utils/plan-batch-movements'
import type { StorefrontAvailability } from '@/features/storefront/types/storefront-availability.types'

export interface StorefrontAvailabilityBranchRow {
  stock: number
  reserved: number
  held: number
  expired: number
  lowStockThreshold: number
}

/**
 * One variant's online availability from its per-branch numbers (M25).
 *
 * `total` is what the store shows (the sum of every branch's sellable units);
 * `maxPerOrder` is what one order can take, since an order ships from a single
 * branch — the largest branch. Both use computeSellableStock, the same rule the
 * checkout and the order creation apply per branch.
 */
export function aggregateStorefrontAvailability(
  tracked: boolean,
  branches: StorefrontAvailabilityBranchRow[],
): StorefrontAvailability {
  if (!tracked) return { tracked: false }

  let total = 0
  let maxPerOrder = 0
  let lowStockThreshold = 0
  for (const branch of branches) {
    const { available } = computeSellableStock(branch)
    total += available
    maxPerOrder = Math.max(maxPerOrder, available)
    lowStockThreshold = Math.max(lowStockThreshold, branch.lowStockThreshold)
  }

  return { tracked: true, total, maxPerOrder, lowStockThreshold }
}

/** Whether the buyer can't take a single unit of this variant online. */
export function isStorefrontOutOfStock(availability: StorefrontAvailability | undefined): boolean {
  return availability?.tracked === true && availability.total === 0
}
