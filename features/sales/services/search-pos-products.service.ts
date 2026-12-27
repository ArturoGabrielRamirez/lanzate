import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import { POS_SEARCH_MAX_QUERY_LENGTH } from '@/features/sales/constants/pos'
import { getPosSearchStockData, searchPosProductsData } from '@/features/sales/data/search-pos-products.data'
import type { PosSearchProductRow } from '@/features/sales/data/search-pos-products.data'
import type { PosStockAvailability } from '@/features/sales/types/order-stock.types'
import type { PosVariantPrice } from '@/features/sales/types/pos-cart-pricing.types'
import type { PosSearchProduct } from '@/features/sales/types/pos-search.types'

/**
 * Cuts the text to POS_SEARCH_MAX_QUERY_LENGTH (UTF-16 units; a surrogate pair
 * at the limit may be split, fine for a search pattern) and trims the end, so a
 * cut that leaves a trailing space does not change the ILIKE.
 */
export function truncatePosSearchQuery(query: string): string {
  return query.slice(0, POS_SEARCH_MAX_QUERY_LENGTH).trimEnd()
}

/**
 * Pure assembly of the results. A failed price part (`prices` null) shows list
 * prices; a failed or missing stock part (`stock` null) leaves `stock: null`
 * so the client falls back to `rawBranchStock`.
 */
export function buildPosSearchProducts(
  rows: PosSearchProductRow[],
  prices: Record<string, PosVariantPrice> | null,
  stock: Record<string, PosStockAvailability> | null,
): PosSearchProduct[] {
  return rows.map((product) => ({
    id: product.id,
    name: product.name,
    imageUrl: product.images[0]?.url ?? null,
    isDigital: product.isDigital,
    trackInventory: product.trackInventory,
    variants: product.variants.map((variant) => {
      const price = prices?.[variant.id]
      const availability = stock?.[variant.id]
      return {
        id: variant.id,
        sku: variant.sku,
        price: variant.price.toNumber(),
        trackInventory: variant.trackInventory,
        label:
          variant.attributeValues.length > 0
            ? variant.attributeValues.map((av) => av.attributeValue.value).join(' / ')
            : null,
        rawBranchStock: variant.inventory.reduce((sum, inv) => sum + inv.quantity, 0),
        campaign: price?.eventName ? { effectivePrice: price.effectivePrice, eventName: price.eventName } : null,
        stock: availability
          ? { tracked: availability.tracked, available: availability.available, expired: availability.expired }
          : null,
      }
    }),
  }))
}

/**
 * Search POS Products Service
 *
 * The products, then campaign prices and sellable stock in parallel with the
 * services the POS already used (single price rule, computeSellableStock).
 * Access is checked by the action. Read only.
 */
export async function searchPosProductsService(params: {
  storeId: string
  branchId: string | null
  query: string
}): Promise<PosSearchProduct[]> {
  const { storeId, branchId } = params
  const rows = await searchPosProductsData({ storeId, branchId, search: truncatePosSearchQuery(params.query) })

  const items = rows.flatMap((p) => p.variants.map((v) => ({ variantId: v.id, productId: p.id })))
  if (items.length === 0) return buildPosSearchProducts(rows, null, null)

  const [priceResult, stockResult] = await Promise.allSettled([
    resolveEffectivePricesBatch(items, storeId),
    branchId ? getPosSearchStockData(items.map((i) => i.variantId), branchId, storeId) : Promise.resolve(null),
  ])

  if (priceResult.status === 'rejected') console.error('[searchPosProducts] prices:', priceResult.reason)
  if (stockResult.status === 'rejected') console.error('[searchPosProducts] stock:', stockResult.reason)

  const prices = priceResult.status === 'fulfilled' ? Object.fromEntries(priceResult.value) : null
  const stock = stockResult.status === 'fulfilled' ? stockResult.value : null
  return buildPosSearchProducts(rows, prices, stock)
}
