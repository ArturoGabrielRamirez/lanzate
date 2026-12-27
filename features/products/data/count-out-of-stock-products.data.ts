import { buildOutOfStockProductsWhere } from '@/features/products/utils/build-out-of-stock-products-where';
import { prisma } from '@/lib/prisma';

/**
 * Counts the active products of a store that have run out of stock (see
 * `buildOutOfStockProductsWhere` for the exact criterion, shared with the list row). It feeds the
 * warning banner of the products list.
 */
export async function countOutOfStockProductsData(storeId: string): Promise<number> {
  return prisma.product.count({ where: buildOutOfStockProductsWhere(storeId) });
}
