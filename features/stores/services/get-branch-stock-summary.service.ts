/**
 * Get Branch Stock Summary Service
 *
 * Aggregates raw inventory rows into summary stats for a branch:
 * total units, distinct products, low-stock items, out-of-stock items.
 *
 * Low-stock is evaluated per row (quantity > 0 && quantity <= lowStockThreshold),
 * requiring JS-level comparison since lowStockThreshold varies per inventory record.
 */

import { cache } from "react";

import { getBranchStockSummaryData } from '@/features/stores/data/get-branch-stock-summary.data';
import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';

async function loadBranchStockSummary(branchId: string): Promise<BranchStockSummaryData> {
    const rows = await getBranchStockSummaryData(branchId);

    let totalUnits = 0;
    let lowStockItems = 0;
    let outOfStockItems = 0;
    const productIds = new Set<string>();

    for (const row of rows) {
        totalUnits += row.quantity;
        productIds.add(row.variant.productId);

        if (row.quantity === 0) {
            outOfStockItems++;
        } else if (row.quantity <= row.lowStockThreshold) {
            lowStockItems++;
        }
    }

    return {
        totalUnits,
        distinctProducts: productIds.size,
        lowStockItems,
        outOfStockItems,
    };
}

/** Cached per request: the details card and the summary card of the branch page both ask for it. */
export const getBranchStockSummaryService = cache(loadBranchStockSummary);
