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
            : 'createdAt-desc';
    const [sortByPart, sortOrderPart] = sortParam.split('-');

    const sortBy = ['name', 'createdAt'].includes(sortByPart)
        ? (sortByPart as 'name' | 'createdAt')
        : 'createdAt';

    const sortOrder = sortOrderPart === 'asc' ? 'asc' : 'desc';

    const pageRaw =
        typeof searchParams.page === 'string'
            ? parseInt(searchParams.page, 10)
            : 1;
    const page = !isNaN(pageRaw) && pageRaw > 0 ? pageRaw : 1;

    const pageSizeRaw =
        typeof searchParams.pageSize === 'string'
            ? parseInt(searchParams.pageSize, 10)
            : 10;
    const pageSize =
        !isNaN(pageSizeRaw) && pageSizeRaw > 0 ? pageSizeRaw : 10;

    return { search, sortBy, sortOrder, page, pageSize };
}
