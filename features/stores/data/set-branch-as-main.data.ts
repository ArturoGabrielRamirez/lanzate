import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Set Branch As Main Data
 *
 * Atomically swaps the "main" flag between two branches of the same store.
 * `previousMainBranchId` is optional so callers that already know there's no
 * current main (shouldn't normally happen, but defensive) can skip that update.
 */
export async function setBranchAsMainData(
    newMainBranchId: string,
    previousMainBranchId: string | null,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;

    if (previousMainBranchId && previousMainBranchId !== newMainBranchId) {
        await client.branch.update({ where: { id: previousMainBranchId }, data: { isMain: false } });
    }

    await client.branch.update({ where: { id: newMainBranchId }, data: { isMain: true } });
}
