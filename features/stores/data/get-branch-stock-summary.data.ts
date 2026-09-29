/**
 * Get Branch Stock Summary Data Function
 *
 * Fetches raw inventory rows for a branch.
 * Computation (totals, low-stock, out-of-stock) is handled in the service layer.
 */

import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function getBranchStockSummaryData(branchId: string, tx?: Prisma.TransactionClient) {
    const client = tx ?? prisma;
    return await client.variantInventory.findMany({
        where: { branchId },
        select: {
            quantity: true,
            lowStockThreshold: true,
            variant: {
                select: { productId: true },
            },
        },
    });
}

export type BranchStockSummaryRow = Awaited<ReturnType<typeof getBranchStockSummaryData>>[number];
