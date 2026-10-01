/**
 * Force-Close Abandoned Stores Service
 *
 * Closes every store whose owner's account has been anonymized — the
 * 30-day account-deletion grace period has lapsed and there's no owner
 * left to manage the store.
 *
 * Unlike the self-service deleteStoreService, this does NOT block on open
 * orders: there is no owner left to resolve them, so the store must close
 * regardless. It reuses deleteStoreData (the same soft-close update Phase 2
 * built), just skips deleteStoreService's open-orders guard.
 *
 * Called only by the /api/stores/close-abandoned cron endpoint — never
 * directly by a user-facing action.
 */

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { deleteStoreData } from '@/features/stores/data/delete-store.data';
import { getStoresOfAnonymizedOwnersData } from '@/features/stores/data/get-stores-of-anonymized-owners.data';
import { prisma } from '@/lib/prisma';

export interface ForceCloseAbandonedStoresResult {
  closedCount: number;
  closedSubdomains: string[];
}

export async function forceCloseAbandonedStoresService(): Promise<ForceCloseAbandonedStoresResult> {
  const candidates = await getStoresOfAnonymizedOwnersData();
  const closedSubdomains: string[] = [];

  for (const store of candidates) {
    // Re-check inside the transaction in case a concurrent run already
    // closed this store — closes the same TOCTOU window the rest of the
    // store-lifecycle services close.
    const didClose = await prisma.$transaction(async (tx) => {
      const current = await tx.store.findUnique({ where: { id: store.id }, select: { deletedAt: true } });
      if (!current || current.deletedAt) return false;

      await deleteStoreData(store.id, tx);
      return true;
    });

    if (!didClose) continue;

    closedSubdomains.push(store.subdomain);

    insertActivityLog({
      userId: store.ownerId,
      storeId: store.id,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: store.id,
      details: 'Store closed automatically — owner account deletion grace period lapsed.',
    }).catch((e) => console.error('[forceCloseAbandonedStoresService] Log error:', e));
  }

  return { closedCount: closedSubdomains.length, closedSubdomains };
}
