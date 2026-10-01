import { isPendingDeletion } from '@/features/profile/utils/deletion-calculator';
import { prisma } from '@/lib/prisma';

/**
 * Is Store Owner Pending Deletion Data
 *
 * True when the store's OWNER (not necessarily the person calling) has an
 * active, uncancelled deletion request. Used to freeze new POS sales for
 * the whole store — owner and employees alike — during the 30-day grace
 * period, so no order can ever be left stranded if the store ends up
 * force-closed with nobody around to resolve it. Existing orders stay
 * manageable (add-order-payment, cancel-order, etc. don't call this).
 */
export async function isStoreOwnerPendingDeletionData(storeId: string): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      owner: {
        select: { deletionRequestedAt: true, isDeletionCancelled: true, isAnonymized: true },
      },
    },
  });

  if (!store) return false;

  return isPendingDeletion(store.owner);
}
