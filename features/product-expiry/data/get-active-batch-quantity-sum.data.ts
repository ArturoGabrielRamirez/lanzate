/**
 * Get Active Batch Quantity Sum Data Function
 *
 * Sums ProductBatch.quantity across all active (quantity > 0) batches for a
 * product. Single source of truth for "does this product have real stock
 * committed to batches" — used both as a boolean (hasActiveBatches = sum > 0)
 * by the tracksExpiry disable guards, and as an exact number by the wizard's
 * stock-vs-batches mismatch warning. See docs/product-edit-variants.md.
 */

import { prisma } from '@/features/core';

import type { PrismaTransactionClient } from '@/features/global/types';

export async function getActiveBatchQuantitySumData(
    productId: string,
    tx?: PrismaTransactionClient,
): Promise<number> {
    const result = await (tx ?? prisma).productBatch.aggregate({
        where: { productId, quantity: { gt: 0 } },
        _sum: { quantity: true },
    });
    return result._sum.quantity ?? 0;
}
