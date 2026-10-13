import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Discard Branch Inventory Data
 *
 * Deletes every VariantInventory row for a branch without moving it
 * anywhere. Used when the owner explicitly chooses to discard current stock
 * while archiving a branch, instead of transferring it elsewhere.
 *
 * Also creates one MANUAL_ADJUSTMENT InventoryMovement per variant with
 * quantity > 0, delta negative, no destination branch — closes
 * docs/inventory-branch-archive.md hallazgo 4 (re-verified branch-delete.md
 * #92): before this, a discard destroyed real stock without leaving a single
 * InventoryMovement row, only a generic ActivityLog(BRANCH_DELETED) with no
 * metadata. MANUAL_ADJUSTMENT was already in InventoryMovementType
 * (prisma/schema.prisma) but had zero usages anywhere in the codebase until
 * now — it fits here better than inventing a new enum value: TRANSFER is
 * reserved for the inherently two-sided branch-to-branch case (see
 * createTransferMovements), and SALE_DEDUCT/CANCEL_RESTOCK/RETURN_RESTOCK are
 * all order-driven. A discard is a one-sided, non-order write-off of stock —
 * exactly the "manual adjustment, no order behind it" case the enum value
 * describes. metadata carries { reason: 'branch_archived' } so this first
 * use is distinguishable from any future manual-adjustment UI that might
 * reuse the same type for a different reason.
 */
export async function discardBranchInventoryData(
    branchId: string,
    createdByUserId: string | null,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;

    const rows = await client.variantInventory.findMany({
        where: { branchId },
        select: { variantId: true, quantity: true },
    });

    for (const row of rows) {
        if (row.quantity <= 0) continue;
        await client.inventoryMovement.create({
            data: {
                variantId: row.variantId,
                branchId,
                type: 'MANUAL_ADJUSTMENT',
                quantityDelta: -row.quantity,
                createdByUserId,
                metadata: { reason: 'branch_archived' },
            },
        });
    }

    await client.variantInventory.deleteMany({ where: { branchId } });
}
