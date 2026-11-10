import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Find Pickup Branch Data
 *
 * Returns the branch id when it belongs to the store, is not archived and
 * takes pickups; null otherwise. Used to validate the pickup branch the POS
 * sends when it sells for pickup at another branch (M3) — the stock of that
 * sale leaves from it.
 *
 * createOrderTransaction calls it only after locking both branches
 * (FOR KEY SHARE, sorted by id), so a close of the pickup branch can't land
 * between this check and the fulfillment (sales-bajo-sale-branch-locks.md).
 */
export async function findPickupBranchData(
  tx: PrismaTransactionClient,
  branchId: string,
  storeId: string,
): Promise<string | null> {
  const branch = await tx.branch.findFirst({
    where: { id: branchId, storeId, deletedAt: null, supportsPickup: true },
    select: { id: true },
  })
  return branch?.id ?? null
}
