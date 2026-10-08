'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreBranchesPaginatedData } from '@/features/stores/data/get-store-branches-paginated.data';
import type {
    GetBranchesFilters,
    PaginatedBranches,
} from '@/features/stores/types/branch-listing.types';

/**
 * Get Branches Server Action
 *
 * Retrieves paginated branches for a store with optional search and sorting.
 *
 * @param filters - Filter and pagination parameters
 * @returns ServerResponse with paginated branches
 */
export async function getBranchesAction(filters: GetBranchesFilters) {
    return actionWrapper<PaginatedBranches>(async () => {
        const result = await getStoreBranchesPaginatedData(filters);
        return formatSuccess('branches.fetched', result);
    });
}
