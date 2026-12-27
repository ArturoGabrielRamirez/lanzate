/**
 * Contract between `getPosOfflineCatalogAction` and the offline preload: one page of the sellable catalog of a
 * store, to be saved on the device. List prices only (campaigns are evaluated by the server when the sale is
 * uploaded) and never the cost of a variant.
 */

export interface PosOfflineCatalogVariant {
  id: string
  sku: string
  barcode: string | null
  /** List price. */
  price: number
  /** Variant-level "track inventory" flag. */
  trackInventory: boolean
  /** Attribute values joined with " / ". */
  label: string | null
  /** Sum of the quantity per branch (branches that are not deleted). */
  stockByBranch: Record<string, number>
}

export interface PosOfflineCatalogProduct {
  id: string
  name: string
  imageUrl: string | null
  isDigital: boolean
  /** Product-level "track inventory" flag. */
  trackInventory: boolean
  /** ISO. The server orders by id; the client keeps this to order `createdAt desc`. */
  createdAt: string
  variants: PosOfflineCatalogVariant[]
}

export interface PosOfflineCatalogPage {
  products: PosOfflineCatalogProduct[]
  /** Id of the last product of this page when there is another page; null on the last one. */
  nextCursor: string | null
  generatedAt: string
}
