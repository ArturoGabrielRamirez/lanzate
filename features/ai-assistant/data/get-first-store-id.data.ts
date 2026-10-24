/**
 * Get First Store ID Data
 *
 * Fetches the ID of the user's first owned store (by creation date).
 * Used by the private layout to provide a default storeId to AiAssistantPanel
 * when no specific store context is active.
 *
 * Returns null if the user has no stores yet.
 *
 * @param userId - The database user ID (not Supabase ID)
 */

import { prisma } from '@/lib/prisma';

export async function getFirstStoreIdData(userId: string): Promise<string | null> {
  const store = await prisma.store.findFirst({
    where: { ownerId: userId, deletedAt: null },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });

  return store?.id ?? null;
}
