/**
 * What the storefront can sell of one variant (M25).
 * - `tracked: false` — the product or the variant doesn't track stock (unlimited).
 * - `total` — units shown to the buyer: sellable units summed across the store's branches.
 * - `maxPerOrder` — units one order can take: the largest single branch, since an order ships from one.
 * - `lowStockThreshold` — the highest threshold among those branches, for "Solo quedan N".
 * - `isDigital` — a digital product (sales-digital-delivery-plan.md, fase 6): sold one
 *   at a time, not shipped. From the database, never from the cart.
 */
export type StorefrontAvailability =
  | { tracked: false; isDigital?: boolean }
  | { tracked: true; total: number; maxPerOrder: number; lowStockThreshold: number; isDigital?: boolean }

export type StorefrontAvailabilityMap = Record<string, StorefrontAvailability>

export interface StorefrontStockLineProps {
  variantId: string
  availability: StorefrontAvailability
}
