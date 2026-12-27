import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types'
import { normalizeSearchText } from '@/features/offline/utils/normalize-search-text'
import type { PosOfflineCatalogProduct } from '@/features/sales/types/pos-offline-catalog.types'

/**
 * From a product of `getPosOfflineCatalogAction` to the record saved in the `catalog` store. `searchText` is the
 * only field the offline search reads: name + sku + barcode of every variant, normalized. Nothing else is added
 * (no cost, no description).
 */
export function buildCatalogRecord(
  product: PosOfflineCatalogProduct,
  context: { storeId: string; ownerId: string; savedAt: string }
): OfflineCatalogProduct {
  const searchParts = [product.name]

  for (const variant of product.variants) {
    searchParts.push(variant.sku)

    if (variant.barcode) {
      searchParts.push(variant.barcode)
    }
  }

  return {
    storeId: context.storeId,
    productId: product.id,
    ownerId: context.ownerId,
    savedAt: context.savedAt,
    name: product.name,
    imageUrl: product.imageUrl,
    isDigital: product.isDigital,
    trackInventory: product.trackInventory,
    createdAt: product.createdAt,
    searchText: normalizeSearchText(searchParts.join(' ')),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      barcode: variant.barcode,
      price: variant.price,
      trackInventory: variant.trackInventory,
      label: variant.label,
      stockByBranch: { ...variant.stockByBranch },
    })),
  }
}
