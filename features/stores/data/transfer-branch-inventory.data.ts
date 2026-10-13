import { createTransferMovements } from '@/features/products/data/transfer-inventory.data';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Transfer Branch Inventory Data
 *
 * Moves every VariantInventory row from one branch to another (used when
 * archiving a branch and the owner chooses to relocate its stock instead of
 * discarding it). Existing destination rows for the same variant get their
 * quantity incremented; otherwise a new row is created.
 *
 * Also creates the TRANSFER InventoryMovement pair (origin negative,
 * destination positive) for every variant actually moved, via the same
 * createTransferMovements helper the day-to-day branch transfer flow uses
 * (features/products/data/transfer-inventory.data.ts) — closes
 * docs/inventory-branch-archive.md hallazgo 4 (re-verified branch-delete.md
 * #92): before this, archiving a branch with stockResolution: 'transfer'
 * moved real stock between branches without leaving a single InventoryMovement
 * row behind, only a generic ActivityLog(BRANCH_DELETED) with no metadata.
 * Rows with quantity === 0 are still moved (unchanged behavior, out of scope
 * for this hallazgo — see hallazgo 5) but skip the movement pair: a delta-0
 * ledger entry wouldn't describe an actual inventory change.
 */
export async function transferBranchInventoryData(
    fromBranchId: string,
    toBranchId: string,
    createdByUserId: string | null,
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

        if (row.quantity > 0) {
            await createTransferMovements(client, {
                variantId: row.variantId,
                sourceBranchId: fromBranchId,
                destinationBranchId: toBranchId,
                quantity: row.quantity,
                createdByUserId,
            });
        }
    }

    await client.variantInventory.deleteMany({ where: { branchId: fromBranchId } });
}
