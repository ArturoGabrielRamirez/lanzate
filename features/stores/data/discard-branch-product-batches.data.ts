import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Discard Branch Product Batches Data
 *
 * Zeroes out every ProductBatch row for a branch when its stock is
 * discarded (not transferred) during archival. Mirrors the schema's own
 * convention for ProductBatch.quantity — "0 means exhausted (kept for
 * audit continuity)" — rather than deleting the rows.
 *
 * Without this, discarded batches keep their original positive quantity
 * forever, pointing at an archived branch: getExpiryAlertCountData and
 * getBatchesByStoreData only filter by storeId/quantity > 0, not whether
 * the branch is closed, so the owner keeps getting "N products expiring
 * soon" alerts for stock they explicitly discarded.
 */
export async function discardBranchProductBatchesData(
    branchId: string,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;
    await client.productBatch.updateMany({
        where: { branchId },
        data: { quantity: 0 },
    });
}
