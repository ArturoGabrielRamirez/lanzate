import { buildBaseProductWhere } from '@/features/products/utils/build-product-where'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { POS_SEARCH_PAGE_SIZE, POS_SEARCH_STATUS } from '@/features/sales/constants/pos'
import { findActiveStoreBranchData } from '@/features/sales/data/find-active-store-branch.data'
import { getStockAvailabilityBatchData } from '@/features/sales/data/get-stock-availability-batch.data'
import type { PosStockAvailability } from '@/features/sales/types/order-stock.types'
import { prisma } from '@/lib/prisma'

/**
 * Search POS Products Data
 *
 * One light query for the POS search: same `where` as the product list (so
 * "matching" never differs), a minimal select, no counts. The inventory sum
 * uses the same filter as getProductsData (closed branches never count; with a
 * branch, only that branch).
 */
export async function searchPosProductsData(params: { storeId: string; branchId: string | null; search: string }) {
  const { storeId, branchId, search } = params

  return prisma.product.findMany({
    where: buildBaseProductWhere({ storeId, status: POS_SEARCH_STATUS, search }),
    orderBy: { createdAt: 'desc' },
    take: POS_SEARCH_PAGE_SIZE,
    select: {
      id: true,
      name: true,
      isDigital: true,
      trackInventory: true,
      images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
      variants: {
        where: { deletedAt: null },
        select: {
          id: true,
          sku: true,
          price: true,
          trackInventory: true,
          attributeValues: { select: { attributeValue: { select: { value: true } } } },
          inventory: {
            where: { branch: { deletedAt: null }, ...(branchId ? { branchId } : {}) },
            select: { quantity: true },
          },
        },
      },
    },
  })
}

export type PosSearchProductRow = Awaited<ReturnType<typeof searchPosProductsData>>[number]

/**
 * Sellable stock of the found variants at the branch. Throws NOT_FOUND when
 * the branch is not an active branch of the store (the caller falls back to
 * the raw branch stock, as the POS did before).
 */
export async function getPosSearchStockData(
  variantIds: string[],
  branchId: string,
  storeId: string,
): Promise<Record<string, PosStockAvailability>> {
  if (!(await findActiveStoreBranchData(prisma, branchId, storeId))) {
    throw new Error(ORDER_ERROR_MESSAGES.NOT_FOUND)
  }
  return getStockAvailabilityBatchData(variantIds, branchId)
}
