/**
 * Get Branch For Edit Data Function
 *
 * Pure database operation to fetch a branch record by ID
 * for use in edit forms. Selects all editable fields.
 * Does NOT contain business logic - only database interaction.
 *
 * @param branchId - The ID of the branch to fetch
 * @returns The branch record if found, null otherwise
 *
 * @example
 * const branch = await getBranchForEditData('branch-123');
 * if (branch) {
 *   console.log(branch.name);
 * }
 */
import type { Branch } from '@prisma/client';

import { prisma } from '@/lib/prisma';

export async function getBranchForEditData(branchId: string): Promise<Branch | null> {
    const branch = await prisma.branch.findUnique({
        where: { id: branchId },
        select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            address: true,
            openingHours: true,
            isMain: true,
            storeId: true,
            createdAt: true,
            updatedAt: true,
        },
    });

    return branch as Branch | null;
}
