/**
 * List Branches For AI Data Function
 *
 * Fetches all branches for a given store, returning only the fields
 * needed by the Lanzatito AI assistant read tool.
 *
 * @param storeId - The store to fetch branches from
 * @returns Array of simplified branch objects (name, address, isActive)
 */
import { prisma } from '@/lib/prisma';

export interface AiBranchItem {
  id: string;
  name: string;
  address: string | null;
  isMain: boolean;
}

export async function listBranchesForAiData(
  storeId: string
): Promise<AiBranchItem[]> {
  const branches = await prisma.branch.findMany({
    where: { storeId },
    select: {
      id: true,
      name: true,
      address: true,
      isMain: true,
    },
    orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
  });

  return branches;
}
