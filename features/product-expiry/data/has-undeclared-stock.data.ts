/**
 * Has Undeclared Stock Data Function
 *
 * True when, for some variant × branch of the product, stock and its lots
 * don't match: stock ≠ SUM(lots with quantity > 0). Stock without lots
 * behind it would be "undeclared" once expiry tracking is on — sales take it
 * as good units and lots drift (M9) — and lots without stock are units the
 * system no longer has.
 *
 * Before A10 (sales-full-audit-2026-10-28.md) a combination counted as
 * declared if it had ANY lot, even one at 0, and only checked whether lots
 * existed, not whether they added up: stock 10 with a lot of 3 passed.
 *
 * Shared by enableExpiryTrackingService (standalone "activar" action) and
 * updateFullProductData's defense-in-depth guard (wizard, admin detail toggle,
 * empty-state "Activar" CTA — all of which write tracksExpiry through the
 * same generic update path without going through that service).
 */

import { prisma } from '@/features/core';
import type { PrismaTransactionClient } from '@/features/global/types';
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key';

export async function hasUndeclaredStockData(
    productId: string,
    tx?: PrismaTransactionClient,
): Promise<boolean> {
    const client = tx ?? prisma;

    const [stockRows, lots] = await Promise.all([
        client.variantInventory.findMany({
            where: { quantity: { gt: 0 }, variant: { productId } },
            select: { variantId: true, branchId: true, quantity: true },
        }),
        client.productBatch.groupBy({
            by: ['variantId', 'branchId'],
            where: { productId, variantId: { not: null }, quantity: { gt: 0 } },
            _sum: { quantity: true },
        }),
    ]);

    const lotsByKey = new Map(lots.map((lot) => [variantBranchKey(lot.variantId!, lot.branchId), lot._sum.quantity ?? 0]));
    const stockByKey = new Map(stockRows.map((row) => [variantBranchKey(row.variantId, row.branchId), row.quantity]));

    for (const key of new Set([...lotsByKey.keys(), ...stockByKey.keys()])) {
        if ((stockByKey.get(key) ?? 0) !== (lotsByKey.get(key) ?? 0)) return true;
    }
    return false;
}
