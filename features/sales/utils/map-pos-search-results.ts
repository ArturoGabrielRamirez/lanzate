import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'
import type { PosVariantResult } from '@/features/sales/types/pos.types'

/**
 * Flattens the search response into the grid's rows. Campaign price only when
 * there is a campaign; `totalStock` is available + expired (point 11) or the
 * raw branch stock when the stock part is missing; `trackInventory` comes from
 * the stock part, else product && variant.
 */
export function mapPosSearchResults(products: PosSearchProduct[]): PosVariantResult[] {
  return products.flatMap((product) =>
    product.variants.map((variant) => ({
      variantId: variant.id,
      productId: product.id,
      productName: product.name,
      sku: variant.sku,
      price: variant.price,
      cost: 0,
      ...(variant.campaign
        ? { eventPrice: variant.campaign.effectivePrice, activeEventName: variant.campaign.eventName }
        : {}),
      totalStock: variant.stock ? variant.stock.available + variant.stock.expired : variant.rawBranchStock,
      expiredStock: variant.stock?.expired ?? 0,
      trackInventory: variant.stock?.tracked ?? (product.trackInventory && variant.trackInventory),
      imageUrl: product.imageUrl,
      isDigital: product.isDigital,
      variantLabel: variant.label,
      ...(variant.isStockFromSaved ? { isStockFromSaved: true } : {}),
    })),
  )
}
