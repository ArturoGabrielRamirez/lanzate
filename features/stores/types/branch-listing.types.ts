/**
 * Branch Listing Types
 *
 * Query, pagination, and URL param types for the branch list page.
 * Component prop types for branch listing components are in components.ts.
 * The core Branch type lives in branch.ts.
 */

import type { SerializedBranch } from '@/features/stores/types/branch';

export interface GetBranchesFilters {
    storeId: string;
    page?: number;
    pageSize?: number;
    search?: string;
    sortBy?: 'name' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
}

export interface PaginatedBranches {
    data: SerializedBranch[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    summaries: Record<string, BranchActivitySummary>;
}

export interface BranchActivitySummary {
    cashRegisterCount: number;
    openShiftCount: number;
    activeEmployeeCount: number;
}

export interface ParsedBranchParams {
    search: string;
    sortBy: 'name' | 'createdAt';
    sortOrder: 'asc' | 'desc';
    page: number;
    pageSize: number;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface BranchesPageProps {
    params: Promise<{ subdomain: string; locale: string }>;
    searchParams: Promise<RawSearchParams>;
}

/**
 * Result of loading the page of branches a URL asks for. `payload` is null when the branches could
 * not be read; `page` is the effective page (the last one when the URL asked for one past the end).
 */
export interface LoadedBranchesPage {
    payload: PaginatedBranches | null;
    page: number;
    pageSize: number;
}
