import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Whether an active branch of this store already has this name, normalized
 * (trim + case-insensitive) — shared by createBranchService and
 * updateBranchService (docs/branch-create.md #70).
 *
 * @param excludeBranchId - Pass the branch being edited so it doesn't collide with itself.
 */
export async function branchNameExistsData(
    storeId: string,
    name: string,
    excludeBranchId?: string,
    tx?: Prisma.TransactionClient
): Promise<boolean> {
    const client = tx ?? prisma;

    const match = await client.branch.findFirst({
        where: {
            storeId,
            deletedAt: null,
            ...(excludeBranchId ? { id: { not: excludeBranchId } } : {}),
            name: { equals: name.trim(), mode: 'insensitive' },
        },
        select: { id: true },
    });

    return match !== null;
}
