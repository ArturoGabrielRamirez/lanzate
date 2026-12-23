/**
 * POS search contract between `searchPosProductsAction` and the search hook:
 * only what the result grid reads, with campaign price and sellable stock
 * already resolved (display only — the sale re-checks everything).
 */

export interface PosSearchVariant {
  id: string
  sku: string
  /** List price. */
  price: number
  /** Variant-level "track inventory" flag. */
  trackInventory: boolean
  /** Attribute values joined with " / ". */
  label: string | null
  /** Fallback when the stock part failed: sum of the branch stock (all branches without a branch). */
  rawBranchStock: number
  /** Null when no campaign applies (or the price part failed: list price is shown). */
  campaign: { effectivePrice: number; eventName: string } | null
  /** Null when the stock part failed or there is no branch: the client uses `rawBranchStock`. */
  stock: { tracked: boolean; available: number; expired: number } | null
  /** `rawBranchStock` comes from the catalog saved on the device (no connection): display only, never blocks a sale. */
  isStockFromSaved?: boolean
}

export interface PosSearchProduct {
  id: string
  name: string
  imageUrl: string | null
  isDigital: boolean
  /** Product-level "track inventory" flag. */
  trackInventory: boolean
  variants: PosSearchVariant[]
}
