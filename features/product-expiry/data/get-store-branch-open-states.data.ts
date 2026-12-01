import { prisma } from '@/features/core';

/**
 * Get Store Branch Open States Data
 *
 * Every branch of the store and whether it is still open (not archived), for the activation preview.
 * Plain read, no locks: the server reads it again under lock when the person confirms.
 */
export async function getStoreBranchOpenStatesData(storeId: string): Promise<{ id: string; isOpen: boolean }[]> {
  const branches = await prisma.branch.findMany({ where: { storeId }, select: { id: true, deletedAt: true } });
  return branches.map((branch) => ({ id: branch.id, isOpen: branch.deletedAt === null }));
}
