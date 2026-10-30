import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Find Pickup Branch Data
 *
 * Returns the branch id when it belongs to the store, is not archived and
 * takes pickups; null otherwise. Used to validate the pickup branch the POS
 * sends when it sells for pickup at another branch (M3) — the stock of that
 * sale leaves from it.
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
