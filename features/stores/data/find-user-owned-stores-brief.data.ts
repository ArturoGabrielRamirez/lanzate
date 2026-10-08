/**
 * Find User Owned Stores Brief Data Function
 *
 * Pure database operation to retrieve the id and name of every active store
 * owned by a user — the minimal shape needed to attribute a per-store plan
 * limit overage to a store name (see getPlanLimitOveragesService).
 *
 * @param userId - The ID of the user whose stores to retrieve
 * @returns Array of { id, name } for active (non soft-closed) owned stores
 */
import { prisma } from '@/lib/prisma';

export async function findUserOwnedStoresBriefData(
  userId: string,
): Promise<Array<{ id: string; name: string }>> {
  return prisma.store.findMany({
    where: { ownerId: userId, deletedAt: null },
    select: { id: true, name: true },
  });
}
