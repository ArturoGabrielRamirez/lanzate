/**
 * Get Store Branches Data Function
 *
 * Pure database operation to retrieve all branches for a specific store.
 * Does NOT contain business logic - only database interaction.
 *
 * @param storeId - The ID of the store to fetch branches for
 * @returns Array of branch records
 *
 * @example
 * const branches = await getStoreBranchesData('store-123');
 */
import type { Branch } from '@/features/stores/types/branch';
import { prisma } from '@/lib/prisma';

export async function getStoreBranchesData(
    storeId: string
): Promise<Branch[]> {
    const branches = await prisma.branch.findMany({
        where: { storeId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
    });

    return branches;
}
