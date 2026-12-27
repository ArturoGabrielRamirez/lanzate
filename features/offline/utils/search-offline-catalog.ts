import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types'
import { normalizeSearchText } from '@/features/offline/utils/normalize-search-text'
import { POS_SEARCH_PAGE_SIZE } from '@/features/sales/constants/pos'
import type { PosSearchProduct, PosSearchVariant } from '@/features/sales/types/pos-search.types'

export interface SearchOfflineCatalogInput {
  query: string
  /** Branch the POS sells from: its saved stock is shown. Without a branch the stock of every branch is added up. */
  branchId: string | null
  /** At most this many products; defaults to the server search's page (`POS_SEARCH_PAGE_SIZE`). */
  limit?: number
}

/** The saved stock of a variant at the branch (or in every branch). Display only: it never blocks a sale. */
function savedStock(stockByBranch: Record<string, number>, branchId: string | null): number {
  if (branchId) {
    return stockByBranch[branchId] ?? 0
  }

  return Object.values(stockByBranch).reduce((sum, quantity) => sum + quantity, 0)
}

/** `true` when the query is exactly the SKU or the barcode of one of the variants (the scanner and "type the code"). */
function hasExactCode(product: OfflineCatalogProduct, query: string): boolean {
  return product.variants.some(
    (variant) => normalizeSearchText(variant.sku) === query || (variant.barcode !== null && normalizeSearchText(variant.barcode) === query)
  )
}

function toSearchVariant(variant: OfflineCatalogProduct['variants'][number], branchId: string | null): PosSearchVariant {
  return {
    id: variant.id,
    sku: variant.sku,
    price: variant.price,
    trackInventory: variant.trackInventory,
    label: variant.label,
    rawBranchStock: savedStock(variant.stockByBranch, branchId),
    // Campaign prices are not saved: the list price is shown and the server evaluates the campaigns on upload.
    campaign: null,
    stock: null,
    isStockFromSaved: true,
  }
}

/**
 * Search Offline Catalog (spec 4.6)
 *
 * The POS search over the catalog saved on the device, with the same shape `searchPosProductsAction` answers so it
 * goes through `mapPosSearchResults` untouched. Case and accents do not matter; a product matches when the query is
 * contained in its `searchText` (name, SKU and barcode of every variant). A product whose SKU or barcode is exactly
 * the query goes first; the rest keep the server's order (`createdAt desc`). An empty query finds nothing.
 */
export function searchOfflineCatalog(catalog: readonly OfflineCatalogProduct[], input: SearchOfflineCatalogInput): PosSearchProduct[] {
  const query = normalizeSearchText(input.query)

  if (query === '') {
    return []
  }

  const limit = input.limit ?? POS_SEARCH_PAGE_SIZE
  const matches = catalog
    .filter((product) => product.searchText.includes(query))
    .map((product) => ({ product, exact: hasExactCode(product, query) }))
    .sort((a, b) => {
      if (a.exact !== b.exact) {
        return a.exact ? -1 : 1
      }

      // ISO strings of the same format sort like dates.
      return a.product.createdAt < b.product.createdAt ? 1 : a.product.createdAt > b.product.createdAt ? -1 : 0
    })

  return matches.slice(0, limit).map(({ product }) => ({
    id: product.productId,
    name: product.name,
    imageUrl: product.imageUrl,
    isDigital: product.isDigital,
    trackInventory: product.trackInventory,
    variants: product.variants.map((variant) => toSearchVariant(variant, input.branchId)),
  }))
}
