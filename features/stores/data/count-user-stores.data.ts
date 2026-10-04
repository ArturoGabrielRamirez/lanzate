/**
 * Count User Stores Data Function
 *
 * Pure database operation to count the number of stores owned by a user.
 * Does NOT contain business logic - only database interaction.
 *
 * @param userId - The ID of the user whose stores to count
 * @param tx - Optional transaction client, so the count can be read inside
 *             the same transaction that later inserts the new store (see
 *             createStoreService) instead of racing it from a separate round trip.
 * @returns The number of stores owned by the user
 *
 * @example
 * const count = await countUserStoresData('user-id-123');
 * console.log(`User has ${count} stores`);
 */
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function countUserStoresData(userId: string, tx?: Prisma.TransactionClient): Promise<number> {
  const client = tx ?? prisma;

  const count = await client.store.count({
    where: {
      ownerId: userId,
      deletedAt: null,
    },
  });

  return count;
}
