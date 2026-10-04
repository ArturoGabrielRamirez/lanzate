/**
 * Count Store Branches Data Function
 *
 * Pure database operation to count branches for a store.
 */

import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Counts the number of branches for a store
 *
 * @param storeId - The store ID to count branches for
 * @param tx - Optional transaction client, so the count can be read inside
 *             the same transaction that later inserts the new branch (see
 *             createBranchService) instead of racing it from a separate round trip.
 * @returns Number of branches
 */
export async function countStoreBranchesData(storeId: string, tx?: Prisma.TransactionClient): Promise<number> {
  const client = tx ?? prisma;
  return client.branch.count({
    where: { storeId, deletedAt: null },
  });
}
