import { prisma } from '@/lib/prisma';

/** True when the branch belongs to the store and is not closed (soft-deleted). */
export async function isOpenStoreBranchData(storeId: string, branchId: string): Promise<boolean> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, storeId, deletedAt: null },
    select: { id: true },
  });
  return branch !== null;
}
