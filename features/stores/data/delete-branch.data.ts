import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Delete Branch Data
 *
 * Soft-deletes the branch (sets deletedAt) instead of a physical DELETE.
 * This keeps Order/OrderPayment/OrderFulfillment/InventoryMovement rows that
 * reference this branchId valid — historical sales and billing data must
 * survive a branch being removed from the active branch list.
 *
 * Ownership and business-rule validation must happen at the service layer.
 */
export async function deleteBranchData(
    branchId: string,
    tx?: Prisma.TransactionClient,
    stockMovedToBranchId: string | null = null,
): Promise<void> {
    const client = tx ?? prisma;
    await client.branch.update({
        where: { id: branchId },
        // Remembers where its stock went, for refunds of its sales later (M12)
        data: { deletedAt: new Date(), stockMovedToBranchId },
    });
}
