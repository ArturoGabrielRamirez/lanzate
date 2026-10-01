import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Has Open Orders Across Owned Stores Data
 *
 * True when any store owned by the user has an order still in progress
 * (QUOTE or OPEN), across any branch of any of their stores. Same
 * "in-progress" definition as hasOpenOrdersAtStoreData — reused here at
 * account scope to block account deletion while anything is unresolved,
 * instead of discovering it 30 days later when the store gets force-closed
 * with no owner left to act.
 */
export async function hasOpenOrdersAcrossOwnedStoresData(
  userId: string,
  tx?: Prisma.TransactionClient
): Promise<boolean> {
  const client = tx ?? prisma;
  const count = await client.order.count({
    where: {
      store: { ownerId: userId },
      lifecycleStatus: { in: ['QUOTE', 'OPEN'] },
    },
  });
  return count > 0;
}
