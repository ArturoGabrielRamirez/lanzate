/**
 * Get Likeable Store Data Function
 *
 * Reads a store (whatever its state) with what is needed to decide if `userId` may add a new like:
 * whether it is visible to the public and whether the user is its owner or an active employee.
 * Returns null when the store does not exist.
 *
 * @param storeId - Database ID of the store
 * @param userId  - Database ID of the user who likes
 */

import { prisma } from '@/features/core';
import type { LikeableStore } from '@/features/likes/types';

export async function getLikeableStoreData(storeId: string, userId: string): Promise<LikeableStore | null> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      ownerId: true,
      isEnabled: true,
      storefrontEnabled: true,
      deletedAt: true,
      employees: { where: { userId, is_active: true }, select: { id: true }, take: 1 },
    },
  });

  if (!store) return null;

  return {
    id: store.id,
    isAvailable: store.isEnabled && store.storefrontEnabled && !store.deletedAt,
    isStoreStaff: store.ownerId === userId || store.employees.length > 0,
  };
}
