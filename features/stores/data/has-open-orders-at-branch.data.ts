import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Has Open Orders At Branch Data
 *
 * True when the branch has any order still in progress (QUOTE or OPEN).
 * Used to block archiving a branch while it has in-flight orders — their
 * InventoryReservation rows would otherwise reference VariantInventory rows
 * that get deleted/moved by the stock resolution step, breaking payment
 * completion for those orders later.
 */
export async function hasOpenOrdersAtBranchData(
    branchId: string,
    tx?: Prisma.TransactionClient
): Promise<boolean> {
    const client = tx ?? prisma;
    const count = await client.order.count({
        where: { branchId, lifecycleStatus: { in: ['QUOTE', 'OPEN'] } },
    });
    return count > 0;
}
