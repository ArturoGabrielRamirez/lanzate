import { prisma } from '@/lib/prisma';

/**
 * Is Store Owner Pending Deletion Data
 *
 * True when the store's OWNER (not necessarily the person calling) ever
 * requested account deletion and never cancelled it. Used to freeze new
 * POS sales for the whole store — owner and employees alike — so no order
 * can ever be left stranded if the store ends up force-closed with nobody
 * around to resolve it. Existing orders stay manageable (add-order-payment,
 * cancel-order, etc. don't call this).
 *
 * Deliberately does NOT exclude anonymized owners the way
 * profile/utils/deletion-calculator.ts's isPendingDeletion does — that
 * exclusion makes sense for the owner's own navigation gate (nothing left
 * to cancel once anonymized), but here it would reopen POS during the gap
 * between the anonymization cron (03:00 UTC) and the force-close cron
 * (03:30 UTC) if the latter is ever delayed — precisely the stranded-order
 * scenario this check exists to prevent. The condition here stays true
 * until the deletion is cancelled, full stop — by the time the store
 * actually force-closes, `requireStoreAccessForAction`'s CLOSED check takes
 * over anyway, so this doesn't need its own "stop once closed" case.
 */
export async function isStoreOwnerPendingDeletionData(storeId: string): Promise<boolean> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: {
      owner: {
        select: { deletionRequestedAt: true, isDeletionCancelled: true },
      },
    },
  });

  if (!store) return false;

  return !!store.owner.deletionRequestedAt && !store.owner.isDeletionCancelled;
}
