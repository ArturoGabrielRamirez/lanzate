/**
 * Count User Stores
 *
 * Data layer function that counts the stores the dashboard grid will show for a
 * user: the ones they own plus the ones they work at, ignoring closed
 * (soft-deleted) stores. Same filters as getUserStoresData, in a single COUNT.
 *
 * @param userId - The database user id (not the Supabase id)
 * @returns Number of visible stores
 * @throws Error if database query fails
 */

import { prisma } from '@/lib/prisma';

export async function countUserStores(userId: string) {
  try {
    return await prisma.store.count({
      where: {
        deletedAt: null,
        OR: [
          { ownerId: userId },
          { employees: { some: { userId, is_active: true } } },
        ],
      },
    });
  } catch (error) {
    console.error('Error counting user stores:', error);
    throw new Error('Failed to count user stores from database');
  }
}
