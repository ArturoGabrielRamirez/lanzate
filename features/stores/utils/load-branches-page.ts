import { getBranchesAction } from '@/features/stores/actions/get-branches.action';
import type { LoadedBranchesPage } from '@/features/stores/types/branch-listing.types';
import { parseBranchQueryParams } from '@/features/stores/utils/branch-params';

/**
 * Loads the page of branches the URL asks for (search, sort, `page`, `pageSize`, read by
 * `parseBranchQueryParams`). A stale `?page=99` (the list got shorter) is clamped to the last page:
 * with branches but none on the asked page it reads again at the last one, and the EFFECTIVE page is
 * returned for the footer. With no branch at all the page stays as asked and the real empty state
 * shows. `payload` is null when the branches cannot be read.
 */
export async function loadBranchesPage(
    storeId: string,
    searchParams: Record<string, string | string[] | undefined>,
): Promise<LoadedBranchesPage> {
    const { search, sortBy, sortOrder, page, pageSize } = parseBranchQueryParams(searchParams);
    const filters = { storeId, pageSize, search: search || undefined, sortBy, sortOrder };

    const result = await getBranchesAction({ ...filters, page });
    if (result.hasError || !result.payload) return { payload: null, page, pageSize };

    const lastPage = Math.max(1, Math.ceil(result.payload.total / pageSize));
    if (result.payload.total === 0 || page <= lastPage) return { payload: result.payload, page, pageSize };

    const clamped = await getBranchesAction({ ...filters, page: lastPage });
    if (clamped.hasError || !clamped.payload) return { payload: null, page: lastPage, pageSize };
    return { payload: clamped.payload, page: lastPage, pageSize };
}
