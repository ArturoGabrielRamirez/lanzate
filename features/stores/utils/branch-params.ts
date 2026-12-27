import { parseListPagination } from '@/features/global/utils/parse-list-pagination';
import {
    BRANCH_DEFAULT_PAGE_SIZE,
    BRANCH_DEFAULT_SORT,
} from '@/features/stores/constants';
import type { ParsedBranchParams } from '@/features/stores/types/branch-listing.types';

/**
 * Parses raw URL search parameters for the branch listing page.
 */
export function parseBranchQueryParams(
    searchParams: Record<string, string | string[] | undefined>
): ParsedBranchParams {
    const search =
        typeof searchParams.search === 'string' ? searchParams.search : '';

    const sortParam =
        typeof searchParams.sort === 'string'
            ? searchParams.sort
            : BRANCH_DEFAULT_SORT;
    const [sortByPart, sortOrderPart] = sortParam.split('-');

    const sortBy = ['name', 'createdAt'].includes(sortByPart)
        ? (sortByPart as 'name' | 'createdAt')
        : 'createdAt';

    const sortOrder = sortOrderPart === 'asc' ? 'asc' : 'desc';

    return {
        search,
        sortBy,
        sortOrder,
        ...parseListPagination(searchParams, BRANCH_DEFAULT_PAGE_SIZE),
    };
}
