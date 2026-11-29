import { prisma } from '@/lib/prisma';

/**
 * Counts the active products of a store that have run out of stock, the same criterion the list
 * row uses for its "Sin stock" badge: not deleted, status ACTIVE, the product counts its stock,
 * it has at least one live variant that counts its stock (a limited one) and none of those
 * variants has a unit in any branch. A product whose variants are all unlimited (the product or
 * the variant does not track inventory) never counts. It feeds the warning banner of the list.
 */
export async function countOutOfStockProductsData(storeId: string): Promise<number> {
  return prisma.product.count({
    where: {
      storeId,
      status: 'ACTIVE',
      deletedAt: null,
      trackInventory: true,
      variants: {
        some: { deletedAt: null, trackInventory: true },
        none: { deletedAt: null, trackInventory: true, inventory: { some: { quantity: { gt: 0 } } } },
      },
    },
  });
}
