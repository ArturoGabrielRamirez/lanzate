/**
 * Branch Detail Types
 *
 * Types for the branch detail page data: stock summary and top products.
 */

import type { ActivityLogEntry } from '@/features/activity-log/types';
import type { SerializedBranch } from '@/features/stores/types/branch';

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

/** A product of the branch as a row of the "Stock" section: its units and whether it is low or out of stock. */
export interface BranchInventoryRow {
    productId: string;
    name: string;
    status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
    units: number;
}

/** A row of the summary version of the "Stock" section. */
export interface BranchInventorySummaryItem {
    key: 'totalUnits' | 'topProduct' | 'stockState';
    label: string;
    value: string;
    /** Greys the value: nothing to pay attention to. */
    muted?: boolean;
}

export type BranchInventoryView =
    | { mode: 'table'; rows: BranchInventoryRow[] }
    | { mode: 'summary'; items: BranchInventorySummaryItem[] };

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

export interface BranchDetailContentProps {
    branch: SerializedBranch;
    storeId: string;
    /** The viewer supervises cash registers (owner or `can_supervise_cash_registers`): the cash card lists the shifts. */
    canSeeCashShifts: boolean;
    /** Name of the store the branch belongs to, shown in the strip of the summary card. */
    storeName: string;
    subdomain: string;
}

export interface BuildBranchSummaryInput {
    branch: SerializedBranch;
    storeName: string;
    stockSummary: BranchStockSummaryData;
    /** Enabled payment methods of the branch. */
    paymentMethodCount: number;
}

export interface BranchSummaryFetcherProps {
    branch: SerializedBranch;
    storeName: string;
}

/** A shift of a register of the branch, as the cash card lists it. */
export interface BranchCashShiftRow {
    id: string;
    status: 'OPEN' | 'CLOSED' | 'CONFLICT';
    openedAt: Date;
    closedAt: Date | null;
    registerName: string;
    /** `null` for an anonymized or unknown cashier. */
    cashierName: string | null;
}

export interface BranchCashSummary {
    /** How the store works with cash registers (`DISABLED` = "Sin cajas"). */
    mode: 'DISABLED' | 'OPTIONAL' | 'REQUIRED';
    /** Active registers of this branch. */
    registerCount: number;
    shifts: BranchCashShiftRow[];
}

/** A row of the cash card of the branch detail. */
export interface BranchCashRow {
    key: string;
    label: string;
    value: string;
    /** Greys the value: nothing to show. */
    muted?: boolean;
}

export interface BranchCashView {
    stateRows: BranchCashRow[];
    shiftRows: BranchCashRow[];
}

export interface BranchCashCardProps {
    branchId: string;
    storeId: string;
    subdomain: string;
    /** The viewer supervises cash registers: only then are the shifts listed. */
    canSeeShifts: boolean;
}

export interface BranchEmployeesItemProps {
    subdomain: string;
    /** The viewer can manage employees: only then does the row have the pencil to the employees page. */
    canManage: boolean;
    label: string;
    value: string;
    /** Tooltip and accessible name of the pencil. */
    tooltip: string;
}

export interface BranchDetailInfoFetcherProps {
    branch: SerializedBranch;
    storeId: string;
    subdomain: string;
}

export interface BranchDetailsCardProps {
    branch: SerializedBranch;
    storeId: string;
    subdomain: string;
    subheaderSlot?: ReactNode;
}

export interface BranchHeroCardProps {
    branchName: string;
    address: string | null;
}

export interface BranchDetailActionsCardProps {
    branch: SerializedBranch;
    subdomain: string;
}

export interface BranchTodayActivityTimelineProps {
    subdomain: string;
    orders: BranchTodayOrder[];
    openingHours: SerializedBranch['openingHours'];
}

export interface BranchTodayActivityFetcherProps {
    branchId: string;
    storeId: string;
    subdomain: string;
    openingHours: SerializedBranch['openingHours'];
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
    /** Branch that charged it, when it is picked up at this one (M3); null otherwise. */
    pickupFromBranchName: string | null;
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

export interface BranchDeleteButtonProps {
  branchId: string;
  branchName: string;
  storeId: string;
  subdomain: string;
}
