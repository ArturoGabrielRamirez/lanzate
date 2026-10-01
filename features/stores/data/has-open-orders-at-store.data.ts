import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Has Open Orders At Store Data
 *
 * True when the store has any order still in progress (QUOTE or OPEN),
 * across any of its branches. Used to block closing a store while it has
 * in-flight orders — mirrors hasOpenOrdersAtBranchData one level up.
 */
export async function hasOpenOrdersAtStoreData(
    storeId: string,
    tx?: Prisma.TransactionClient
): Promise<boolean> {
    const client = tx ?? prisma;
    const count = await client.order.count({
        where: { storeId, lifecycleStatus: { in: ['QUOTE', 'OPEN'] } },
    });
    return count > 0;
}
