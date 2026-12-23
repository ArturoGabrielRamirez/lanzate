import { buildBaseProductWhere } from '@/features/products/utils/build-product-where'
import { POS_SEARCH_STATUS } from '@/features/sales/constants/pos'
import { prisma } from '@/lib/prisma'

/**
 * Get POS Offline Catalog Data
 *
 * One page of the sellable products of a store, ordered by id (stable for the cursor). Same `where` as the POS
 * search, so "sellable" never differs. The extra row (`take: limit + 1`) tells the service whether there is another
 * page. Minimal select: the variant `cost` is NOT selected. Closed branches never count in the inventory.
 */
export async function getPosOfflineCatalogData(params: { storeId: string; cursor: string | null; limit: number }) {
  const { storeId, cursor, limit } = params

  return prisma.product.findMany({
    where: {
      ...buildBaseProductWhere({ storeId, status: POS_SEARCH_STATUS }),
      // `id > cursor` (not Prisma `cursor` + `skip`): still correct if the cursor product is deleted or archived
      // between two pages.
      ...(cursor ? { id: { gt: cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
    select: {
      id: true,
      name: true,
      createdAt: true,
      isDigital: true,
      trackInventory: true,
      images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
      variants: {
        where: { deletedAt: null },
        select: {
          id: true,
          sku: true,
          barcode: true,
          price: true,
          trackInventory: true,
          attributeValues: { select: { attributeValue: { select: { value: true } } } },
          inventory: {
            where: { branch: { deletedAt: null } },
            select: { branchId: true, quantity: true },
          },
        },
      },
    },
  })
}

export type PosOfflineCatalogRow = Awaited<ReturnType<typeof getPosOfflineCatalogData>>[number]
