import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Transfer Branch Inventory Data
 *
 * Moves every VariantInventory row from one branch to another (used when
 * archiving a branch and the owner chooses to relocate its stock instead of
 * discarding it). Existing destination rows for the same variant get their
 * quantity incremented; otherwise a new row is created.
 */
export async function transferBranchInventoryData(
    fromBranchId: string,
    toBranchId: string,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;

    const sourceRows = await client.variantInventory.findMany({
        where: { branchId: fromBranchId },
        select: { variantId: true, quantity: true, lowStockThreshold: true },
    });

    for (const row of sourceRows) {
        await client.variantInventory.upsert({
            where: { variantId_branchId: { variantId: row.variantId, branchId: toBranchId } },
            update: { quantity: { increment: row.quantity } },
            create: {
                variantId: row.variantId,
                branchId: toBranchId,
                quantity: row.quantity,
                lowStockThreshold: row.lowStockThreshold,
            },
        });
    }

    await client.variantInventory.deleteMany({ where: { branchId: fromBranchId } });
}
