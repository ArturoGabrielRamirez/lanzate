/**
 * Get Branch Stock Summary Data Function
 *
 * Fetches raw inventory rows for a branch.
 * Computation (totals, low-stock, out-of-stock) is handled in the service layer.
 */

import { prisma } from '@/lib/prisma';

export async function getBranchStockSummaryData(branchId: string) {
    return await prisma.variantInventory.findMany({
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
