import type { OfflineCatalogProduct } from '@/features/offline/types/offline-storage.types'
import { normalizeSearchText } from '@/features/offline/utils/normalize-search-text'
import { isStockTracked } from '@/features/products/utils/is-stock-tracked'
import type { PosVariantResult } from '@/features/sales/types/pos.types'

/**
 * Find Offline Variant By Barcode
 *
 * The variant whose barcode is exactly the scanned code (case and surrounding spaces ignored), in the shape
 * `getVariantByBarcodeAction` answers, or `null`. The catalog only has sellable products (the preload saves the same
 * ones the POS search finds). `cost` is 0 (it is never saved; the server calculates it) and `totalStock` is the saved
 * stock of every branch, display only: `isStockFromSaved` tells the POS never to refuse a sale because of it.
 */
export function findOfflineVariantByBarcode(
  catalog: readonly OfflineCatalogProduct[],
  code: string
): PosVariantResult | null {
  const wanted = normalizeSearchText(code)

  if (wanted === '') {
    return null
  }

  for (const product of catalog) {
    const variant = product.variants.find((candidate) => candidate.barcode !== null && normalizeSearchText(candidate.barcode) === wanted)

    if (variant) {
      return {
        variantId: variant.id,
        productId: product.productId,
        productName: product.name,
        sku: variant.sku,
        price: variant.price,
        cost: 0,
        totalStock: Object.values(variant.stockByBranch).reduce((sum, quantity) => sum + quantity, 0),
        trackInventory: isStockTracked({ productTrackInventory: product.trackInventory, variantTrackInventory: variant.trackInventory }),
        imageUrl: product.imageUrl,
        variantLabel: variant.label,
        isDigital: product.isDigital,
        isStockFromSaved: true,
      }
    }
  }

  return null
}
