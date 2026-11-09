import type { StorefrontAvailability } from '@/features/storefront/types/storefront-availability.types'

/**
 * Most units of a variant one order can take, or null for no cap: a tracked
 * variant's largest branch (M25), and 1 for a digital product — one download
 * per purchase (sales-digital-delivery-plan.md, fase 6). The server checks
 * both again when the order is placed.
 */
export function getStorefrontMaxPerOrder(availability: StorefrontAvailability | null | undefined): number | null {
  if (!availability) return null
  const stockCap = availability.tracked ? availability.maxPerOrder : null
  if (!availability.isDigital) return stockCap
  return stockCap === null ? 1 : Math.min(stockCap, 1)
}
