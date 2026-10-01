/**
 * Delete Store Data
 *
 * Soft-closes the store (sets deletedAt) instead of a physical DELETE —
 * mirrors deleteBranchData. Products/Orders/Branches/Payments that reference
 * this storeId must keep a valid storeId for billing, reporting, and legal
 * retention purposes.
 *
 * Business-rule validation (ownership, open orders) must happen at the
 * service layer, inside the same transaction passed as `tx`.
 */

import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function deleteStoreData(storeId: string, tx?: Prisma.TransactionClient): Promise<void> {
  const client = tx ?? prisma;
  await client.store.update({
    where: { id: storeId },
    data: {
      deletedAt: new Date(),
      isEnabled: false,
      storefrontEnabled: false,
    },
  });
}
