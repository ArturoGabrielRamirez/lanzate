import type { Prisma } from '@prisma/client';

/**
 * Prisma `where` of the active products of a store that have run out of stock, the same criterion
 * the list row uses for its "Sin stock" badge: not deleted, status ACTIVE, the product counts its
 * stock, it has at least one live variant that counts its stock (a limited one) and none of those
 * variants has a unit in a live branch (units in closed branches do not count, as in the row's
 * total). A product whose variants are all unlimited never matches.
 */
export function buildOutOfStockProductsWhere(storeId: string): Prisma.ProductWhereInput {
  return {
    storeId,
    status: 'ACTIVE',
    deletedAt: null,
    trackInventory: true,
    variants: {
      some: { deletedAt: null, trackInventory: true },
      none: {
        deletedAt: null,
        trackInventory: true,
        inventory: { some: { quantity: { gt: 0 }, branch: { deletedAt: null } } },
      },
    },
  };
}
