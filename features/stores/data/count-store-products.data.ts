/**
 * Count Store Products Data Function
 *
 * Pure database operation to count all products for a store (all statuses).
 */

import { prisma } from '@/lib/prisma';

/**
 * Counts the total number of products for a store (ACTIVE + DRAFT + ARCHIVED).
 *
 * @param storeId - The store ID to count products for
 * @returns Total number of products for the store
 */
export async function countStoreProductsData(storeId: string): Promise<number> {
  return prisma.product.count({
    // A deleted product doesn't count (sales-bajo-archived-variant-stock.md)
    where: { storeId, deletedAt: null },
  });
}

