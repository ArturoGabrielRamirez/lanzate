import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Transfer Branch Product Batches Data
 *
 * Re-points every ProductBatch row with remaining quantity from one branch
 * to another when a branch's stock is transferred during archival. Unlike
 * VariantInventory, ProductBatch has no per-branch uniqueness constraint —
 * each lot is an independent record, so this is a plain bulk re-assignment,
 * no merging. Without this, expiry tracking (POS warnings, FIFO deduction)
 * for the moved stock would silently go dark at the destination branch.
 *
 * Batches already at quantity = 0 (sold, consumed, or closed via a
 * RENOVADO batch adjustment) are intentionally excluded: they are pure
 * history with nothing physically moving, so they keep pointing at the
 * branch where they actually happened — the same convention Order,
 * OrderPayment and InventoryMovement already follow for an archived branch.
 */
export async function transferBranchProductBatchesData(
    fromBranchId: string,
    toBranchId: string,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;
    await client.productBatch.updateMany({
        where: { branchId: fromBranchId, quantity: { gt: 0 } },
        data: { branchId: toBranchId },
    });
}
