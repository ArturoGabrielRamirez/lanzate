/**
 * Get Branch Top Products Data Function
 *
 * Fetches all inventory rows for a branch with full variant→product→image includes.
 * Grouping, sorting, and top-N selection are handled in the service layer.
 */

import { prisma } from '@/lib/prisma';

export async function getBranchTopProductsData(branchId: string) {
    return await prisma.variantInventory.findMany({
        where: { branchId },
        include: {
            variant: {
                include: {
                    product: {
                        include: {
                            images: {
                                where: { isPrimary: true },
                                take: 1,
                            },
                        },
                    },
                },
            },
        },
    });
}

export type BranchTopProductsRow = Awaited<ReturnType<typeof getBranchTopProductsData>>[number];
