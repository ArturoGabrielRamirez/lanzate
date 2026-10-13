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
 *
 * Also clears holdStatus back to null alongside the quantity (docs/
 * inventory-branch-archive.md hallazgo 2). A batch with
 * holdStatus: 'PENDING_CREDIT' is mid-dispute with a supplier
 * (approveBatchAdjustmentService, RECLAMO_PROVEEDOR) — it still counts as
 * real stock until the credit is resolved. Archiving a branch zeroes it
 * out through this same path, not through resolveBatchHoldService, so
 * without this the row would be left at quantity: 0 with
 * holdStatus: 'PENDING_CREDIT' forever — an "in dispute" state with no
 * live batch left for it to apply to. This does not resolve the dispute
 * (the originating BatchAdjustment stays PENDING, no credited quantity is
 * recorded) — it only prevents the hold flag from surviving past the
 * point where it can mean anything.
 */
export async function discardBranchProductBatchesData(
    branchId: string,
    tx?: Prisma.TransactionClient
): Promise<void> {
    const client = tx ?? prisma;
    await client.productBatch.updateMany({
        where: { branchId },
        data: { quantity: 0, holdStatus: null },
    });
}
