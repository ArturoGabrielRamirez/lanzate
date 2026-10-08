import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Discard Branch Inventory Data
 *
 * Deletes every VariantInventory row for a branch without moving it
 * anywhere. Used when the owner explicitly chooses to discard current stock
 * while archiving a branch, instead of transferring it elsewhere.
 */
export async function discardBranchInventoryData(
    branchId: string,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;
    await client.variantInventory.deleteMany({ where: { branchId } });
}
