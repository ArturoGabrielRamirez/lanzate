import { prisma } from '@/lib/prisma';

/**
 * Get Stores Of Anonymized Owners Data
 *
 * Finds every active (not yet closed) store whose owner's account has
 * already been anonymized — the 30-day account-deletion grace period has
 * lapsed. These stores have no owner left to manage them and must be
 * force-closed. See forceCloseAbandonedStoresService.
 */
export async function getStoresOfAnonymizedOwnersData() {
  return prisma.store.findMany({
    where: {
      deletedAt: null,
      owner: { isAnonymized: true },
    },
    select: { id: true, subdomain: true, ownerId: true },
  });
}
