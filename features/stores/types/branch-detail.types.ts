/**
 * Branch Detail Types
 *
 * Types for the branch detail page data: stock summary and top products.
 */

import type { ActivityLogEntry } from '@/features/activity-log/types';
import type { Branch } from '@/features/stores/types/branch';

import type { ProductStatus } from '@prisma/client';
import type { ReactNode } from 'react';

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

export interface BranchDetailContentProps {
    branch: Branch;
    storeId: string;
    subdomain: string;
}

export interface BranchDetailInfoFetcherProps {
    branch: Branch;
    storeId: string;
    subdomain: string;
}

export interface BranchDetailsCardProps {
    branch: Branch;
    subdomain: string;
    subheaderSlot: ReactNode;
}

export interface BranchHeroCardProps {
    branchName: string;
    address: string | null;
}

export interface BranchDetailActionsCardProps {
    branch: Branch;
    subdomain: string;
}

export interface BranchTodayActivityTimelineProps {
    branchId: string;
    storeId: string;
    subdomain: string;
    orders: BranchTodayOrder[];
    openingHours: Branch['openingHours'];
}

export interface BranchTodayActivityFetcherProps {
    branchId: string;
    storeId: string;
    subdomain: string;
    openingHours: Branch['openingHours'];
}

export interface BranchTodayOrder {
    id: string;
    saleNumber: number;
    customerName: string | null;
    total: number;
    currency: string;
    lifecycleStatus: string;
    paymentStatus: string;
    createdAt: string;
    itemCount: number;
}

export interface BranchActivityHour {
    hour: number;
    label: string;
    orders: BranchTodayOrder[];
}

export interface BranchActivityTimelineBarProps {
    visibleHours: BranchActivityHour[];
    activeHour: number;
    progress: number;
    onHourClick: () => void;
}

export interface TimelineOrderRowProps {
    order: BranchTodayOrder;
    subdomain: string;
}

export interface GetBranchTodayOrdersInput {
    branchId: string;
    storeId: string;
    start: Date;
    end: Date;
}

export interface GetBranchActivityLogsInput {
    branchId: string;
    storeId: string;
    page?: number;
    pageSize?: number;
}

export interface GetBranchActivityLogsResult {
    entries: ActivityLogEntry[];
    total: number;
    page: number;
    pageSize: number;
}

export interface BranchActivityLogFetcherProps {
    branchId: string;
    storeId: string;
    subdomain: string;
}

export interface BranchOpeningHoursCardProps {
  openingHours: unknown;
}

export interface BranchDeleteButtonProps {
  branchId: string;
  storeId: string;
  subdomain: string;
  isMain: boolean;
  isLastBranch: boolean;
  otherBranches: { id: string; name: string }[];
}
