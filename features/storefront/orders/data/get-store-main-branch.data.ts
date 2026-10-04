import { prisma } from '@/lib/prisma'

/**
 * Returns the ID of the main branch for a store.
 * Falls back to the first branch if no main branch is explicitly set.
 * Returns null when the store has no branches.
 */
export async function getStoreMainBranchData(storeId: string): Promise<string | null> {
  const branch = await prisma.branch.findFirst({
    where: { storeId, deletedAt: null },
    orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    select: { id: true },
  })

  return branch?.id ?? null
}
