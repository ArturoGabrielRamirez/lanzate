/**
 * Get Product Count By User ID Data Function
 *
 * Returns the total number of products owned by a user across all their stores.
 * Used to determine if a newly created product is the user's first product.
 *
 * @param userId - The database user ID (not the Supabase auth ID)
 * @returns Total count of products across all stores owned by the user
 *
 * @example
 * ```ts
 * const count = await getProductCountByUserId(dbUser.id);
 * if (count === 1) {
 *   // This is the user's first product — send milestone email
 * }
 * ```
 */

import { prisma } from '@/lib/prisma';

export async function getProductCountByUserId(userId: string): Promise<number> {
  return prisma.product.count({
    where: {
      store: {
        ownerId: userId,
      },
      // A deleted product doesn't count (sales-bajo-archived-variant-stock.md)
      deletedAt: null,
    },
  });
}
