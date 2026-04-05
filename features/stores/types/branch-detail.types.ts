/**
 * Branch Detail Types
 *
 * Types for the branch detail page data: stock summary and top products.
 */

import type { Branch } from '@/features/stores/types/branch';

import type { ProductStatus } from '@prisma/client';

export interface BranchStockSummaryData {
    totalUnits: number;
    distinctProducts: number;
    lowStockItems: number;   // quantity > 0 && quantity <= lowStockThreshold
    outOfStockItems: number; // quantity === 0
}

export interface BranchTopProductItem {
    productId: string;
    name: string;
    brand: string | null;
    status: ProductStatus;
    imageUrl: string | null;
    variantCount: number;    // number of variants with inventory in this branch
    totalStock: number;
    hasLowStock: boolean;    // any variant has quantity > 0 && quantity <= lowStockThreshold
    hasOutOfStock: boolean;  // any variant has quantity === 0
}

export interface GetBranchTopProductsInput {
    branchId: string;
    limit?: number;
}

export interface GetBranchStockSummaryInput {
    branchId: string;
}

export interface OpeningHoursDisplayProps {
    openingHours: import('@/features/stores/types/branch').OpeningHours;
}

export interface OpeningHoursCardDisplayProps {
    openingHours: import('@/features/stores/types/branch').Branch["openingHours"];
    variant?: "compact" | "pills";
}

export interface BranchDetailPageProps {
    params: Promise<{ subdomain: string; branchId: string; locale: string }>;
}

export interface BranchDetailHeaderProps {
    branch: Branch;
    subdomain: string;
}
