/**
 * Branch Listing Types
 *
 * Types specific to the branch list page (pagination, filters, container props).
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

export interface BranchListContainerProps {
    branches: Branch[];
    total: number;
    storeId: string;
    subdomain: string;
}

export interface ParsedBranchParams {
    search: string;
    sortBy: 'name' | 'createdAt';
    sortOrder: 'asc' | 'desc';
    page: number;
    pageSize: number;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface BranchListFetcherProps {
    storeId: string;
    subdomain: string;
    searchParams: RawSearchParams;
}

export interface BranchFiltersProps {
    search: string;
    sort: string;
    isPending: boolean;
    onSearchChange: (value: string) => void;
    onSortChange: (value: string) => void;
    onClearFilters: () => void;
    className?: string;
}
