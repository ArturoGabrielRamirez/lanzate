import type { PrismaTransactionClient } from '@/features/global/types'

/**
 * Find Active Store Branch Data
 *
 * Returns the branch id when it belongs to the store and is not archived,
 * null otherwise. Used to validate a client-provided pickup branch.
 */
export async function findActiveStoreBranchData(
  tx: PrismaTransactionClient,
  branchId: string,
  storeId: string,
): Promise<string | null> {
  const branch = await tx.branch.findFirst({
    where: { id: branchId, storeId, deletedAt: null },
    select: { id: true },
  })
  return branch?.id ?? null
}
