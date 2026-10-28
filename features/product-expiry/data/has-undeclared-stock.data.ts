/**
 * Has Undeclared Stock Data Function
 *
 * Detects the data-loss scenario documented in docs/inventory-batches-expiry.md
 * hallazgo 6 (and docs/branch-delete.md hallazgo #99): a variant+branch that
 * already carries VariantInventory stock with zero ProductBatch rows behind it
 * would have that stock silently overwritten the moment the first batch gets
 * created, because createBatchService resyncs VariantInventory to
 * SUM(ProductBatch) (an absolute set, not an increment) — see
 * create-batch.service.ts.
 *
 * Shared by enableExpiryTrackingService (standalone "activar" action) and
 * updateFullProductData's defense-in-depth guard (wizard, admin detail toggle,
 * empty-state "Activar" CTA — all of which write tracksExpiry through the
 * same generic update path without going through that service).
 */

import { prisma } from '@/features/core';

import type { PrismaTransactionClient } from '@/features/global/types';

export async function hasUndeclaredStockData(
    productId: string,
    tx?: PrismaTransactionClient,
): Promise<boolean> {
    const client = tx ?? prisma;

    const variantsWithStock = await client.variantInventory.findMany({
        where: {
            quantity: { gt: 0 },
            variant: { productId },
        },
        select: { variantId: true, branchId: true },
    });

    if (variantsWithStock.length === 0) {
        return false;
    }

    const existingBatches = await client.productBatch.findMany({
        where: { productId },
        select: { variantId: true, branchId: true },
    });

    const combosWithBatches = new Set(
        existingBatches.map((batch) => `${batch.variantId}:${batch.branchId}`),
    );

    return variantsWithStock.some(
        (entry) => !combosWithBatches.has(`${entry.variantId}:${entry.branchId}`),
    );
}
