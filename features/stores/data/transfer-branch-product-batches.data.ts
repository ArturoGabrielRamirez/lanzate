import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Transfer Branch Product Batches Data
 *
 * Re-points every ProductBatch row from one branch to another when a
 * branch's stock is transferred during archival. Unlike VariantInventory,
 * ProductBatch has no per-branch uniqueness constraint — each lot is an
 * independent record, so this is a plain bulk re-assignment, no merging.
 * Without this, expiry tracking (POS warnings, FIFO deduction) for the
 * moved stock would silently go dark at the destination branch.
 */
export async function transferBranchProductBatchesData(
    fromBranchId: string,
    toBranchId: string,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;
    await client.productBatch.updateMany({
        where: { branchId: fromBranchId },
        data: { branchId: toBranchId },
    });
}
