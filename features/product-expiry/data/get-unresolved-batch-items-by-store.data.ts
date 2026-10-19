/**
 * Get Unresolved Batch Items By Store Data Function
 *
 * Finds ProductBatch rows on hold (holdStatus: 'PENDING_CREDIT') and
 * BatchAdjustment rows still PENDING approval for a store — the two things
 * that become permanently unreachable once the store closes (docs/
 * inventory-store-close.md hallazgo 1): closing renames the store's
 * subdomain, and every action on this flow resolves access by subdomain
 * (requireStoreAccessForActionBySubdomain), so there's no path left to
 * approve/reject them afterwards, for the owner or anyone else.
 *
 * Read-only — used right before a store closes (manual or forced) to
 * capture, for the activity log, what's about to be stranded.
 */

import { prisma } from '@/features/core';

import type { Prisma } from '@prisma/client';

export interface UnresolvedBatchItems {
    pendingHoldBatchIds: string[];
    pendingAdjustmentIds: string[];
    // Index signature so this is structurally assignable to the activity
    // log's `metadata?: Record<string, unknown>` field.
    [key: string]: string[];
}

export async function getUnresolvedBatchItemsByStoreData(
    storeId: string,
    tx?: Prisma.TransactionClient
): Promise<UnresolvedBatchItems> {
    const client = tx ?? prisma;

    const [heldBatches, pendingAdjustments] = await Promise.all([
        client.productBatch.findMany({
            where: { storeId, holdStatus: 'PENDING_CREDIT' },
            select: { id: true },
        }),
        client.batchAdjustment.findMany({
            where: { status: 'PENDING', batch: { storeId } },
            select: { id: true },
        }),
    ]);

    return {
        pendingHoldBatchIds: heldBatches.map((batch) => batch.id),
        pendingAdjustmentIds: pendingAdjustments.map((adjustment) => adjustment.id),
    };
}
