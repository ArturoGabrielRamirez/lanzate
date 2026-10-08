/**
 * Archive Store Branches Data
 *
 * Bulk variant of deleteBranchData, scoped by storeId instead of a single
 * branch id — used when a whole store closes (self-service or force-close
 * of an abandoned store) so its branches don't keep reading as "active"
 * (deletedAt = null) indefinitely for a dead store. Without this, any code
 * that queries Branch/VariantInventory by storeId without first checking
 * the parent store's deletedAt treats them as live — see the AI-assistant
 * bypass this was written to prevent recurring, in
 * docs/account-store-branch-lifecycle.md §2.2.
 *
 * Unlike the single-branch archival flow (delete-branch.service.ts), this
 * does NOT run stock resolution (transfer/discard) first — there's no other
 * active branch in the same store to transfer to by the time the whole
 * store is closing, and the store becomes fully inaccessible afterward
 * (no read-only view), so any leftover VariantInventory/ProductBatch rows
 * just sit orphaned on the archived branch — the same "harmless, not worth
 * cleaning up" state already accepted for zero-quantity rows in 3.2.
 */

import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function archiveStoreBranchesData(
  storeId: string,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const client = tx ?? prisma;

  const { count } = await client.branch.updateMany({
    where: { storeId, deletedAt: null },
    data: { deletedAt: new Date() },
  });

  return count;
}
