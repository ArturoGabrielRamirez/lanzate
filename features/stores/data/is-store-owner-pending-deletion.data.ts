import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Is Store Owner Pending Deletion Data
 *
 * True when the store's OWNER ever requested account deletion and never
 * cancelled it. Used to freeze operations that would leave the store in an
 * inconsistent state if it ends up force-closed mid-grace-period:
 * - Inviting / resending invitations to new employees
 * - Creating/deleting products, variants, and bundles
 * - POS sales
 *
 * Accepts an optional `tx` so callers inside a transaction read the same
 * tx-scoped snapshot instead of a separate connection.
 */
export async function isStoreOwnerPendingDeletionData(
  storeId: string,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  const client = tx ?? prisma;

  const store = await client.store.findUnique({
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
