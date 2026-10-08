/**
 * Get Branch Top Products Service
 *
 * Groups inventory rows by product, aggregates stock totals,
 * and returns the top N products ordered by total stock descending.
 */

import { BRANCH_TOP_PRODUCTS_DEFAULT_LIMIT } from '@/features/stores/constants';
import { getBranchTopProductsData } from '@/features/stores/data/get-branch-top-products.data';
import type { BranchTopProductItem, GetBranchTopProductsInput } from '@/features/stores/types/branch-detail.types';

export async function getBranchTopProductsService(
    input: GetBranchTopProductsInput,
): Promise<BranchTopProductItem[]> {
    const { branchId, limit = BRANCH_TOP_PRODUCTS_DEFAULT_LIMIT } = input;
    const rows = await getBranchTopProductsData(branchId);

    // Group by productId
    const productMap = new Map<string, {
        name: string;
        brand: string | null;
        status: BranchTopProductItem['status'];
        imageUrl: string | null;
        variantCount: number;
        totalStock: number;
        hasLowStock: boolean;
        hasOutOfStock: boolean;
    }>();

    for (const row of rows) {
        const { product } = row.variant;
        const productId = product.id;
        const imageUrl = product.images[0]?.url ?? null;

        const existing = productMap.get(productId);

        if (!existing) {
            productMap.set(productId, {
                name: product.name,
                brand: product.brand,
                status: product.status,
                imageUrl,
                variantCount: 1,
                totalStock: row.quantity,
                hasLowStock: row.quantity > 0 && row.quantity <= row.lowStockThreshold,
                hasOutOfStock: row.quantity === 0,
            });
        } else {
            existing.variantCount++;
            existing.totalStock += row.quantity;
            if (row.quantity > 0 && row.quantity <= row.lowStockThreshold) existing.hasLowStock = true;
            if (row.quantity === 0) existing.hasOutOfStock = true;
        }
    }

    return Array.from(productMap.entries())
        .map(([productId, data]) => ({ productId, ...data }))
        .sort((a, b) => b.totalStock - a.totalStock)
        .slice(0, limit);
}
