import { getPosOfflineCatalogData } from '@/features/sales/data/get-pos-offline-catalog.data'
import type { PosOfflineCatalogRow } from '@/features/sales/data/get-pos-offline-catalog.data'
import type { PosOfflineCatalogPage, PosOfflineCatalogProduct } from '@/features/sales/types/pos-offline-catalog.types'

/**
 * Pure assembly of one page: `Decimal` to number, `label` (attribute values joined with " / ", as the POS search
 * does) and the stock summed per branch. The row beyond `limit` is not returned: it only says there is more.
 */
export function buildPosOfflineCatalogPage(rows: PosOfflineCatalogRow[], limit: number): PosOfflineCatalogPage {
  const hasMore = rows.length > limit
  const pageRows = hasMore ? rows.slice(0, limit) : rows

  const products: PosOfflineCatalogProduct[] = pageRows.map((product) => ({
    id: product.id,
    name: product.name,
    imageUrl: product.images[0]?.url ?? null,
    isDigital: product.isDigital,
    trackInventory: product.trackInventory,
    createdAt: product.createdAt.toISOString(),
    variants: product.variants.map((variant) => {
      const stockByBranch: Record<string, number> = {}
      for (const inv of variant.inventory) {
        stockByBranch[inv.branchId] = (stockByBranch[inv.branchId] ?? 0) + inv.quantity
      }

      return {
        id: variant.id,
        sku: variant.sku,
        barcode: variant.barcode ?? null,
        price: variant.price.toNumber(),
        trackInventory: variant.trackInventory,
        label:
          variant.attributeValues.length > 0
            ? variant.attributeValues.map((av) => av.attributeValue.value).join(' / ')
            : null,
        stockByBranch,
      }
    }),
  }))

  return {
    products,
    nextCursor: hasMore && pageRows.length > 0 ? pageRows[pageRows.length - 1].id : null,
    generatedAt: new Date().toISOString(),
  }
}

/**
 * Get POS Offline Catalog Service
 *
 * One page of the sellable catalog of a store, to be saved on the device. Access is checked by the action.
 * Read only, no consistency between pages (the server re-checks everything when the sale is uploaded).
 */
export async function getPosOfflineCatalogService(params: {
  storeId: string
  cursor: string | null
  limit: number
}): Promise<PosOfflineCatalogPage> {
  const rows = await getPosOfflineCatalogData(params)
  return buildPosOfflineCatalogPage(rows, params.limit)
}
