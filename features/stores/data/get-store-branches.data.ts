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

import type { Prisma } from '@prisma/client';

export async function getStoreBranchesData(
    storeId: string,
    tx?: Prisma.TransactionClient
): Promise<Branch[]> {
    const client = tx ?? prisma;
    const branches = await client.branch.findMany({
        where: { storeId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
    });

    return branches;
}
