/**
 * Branch Listing Types
 *
 * Query, pagination, and URL param types for the branch list page.
 * Component prop types for branch listing components are in components.ts.
 * The core Branch type lives in branch.ts.
 */

import type { Branch } from '@/features/stores/types/branch';

export interface GetBranchesFilters {
    storeId: string;
    page?: number;
    pageSize?: number;
    search?: string;
    sortBy?: 'name' | 'createdAt';
    sortOrder?: 'asc' | 'desc';
}

export interface PaginatedBranches {
    data: Branch[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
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
