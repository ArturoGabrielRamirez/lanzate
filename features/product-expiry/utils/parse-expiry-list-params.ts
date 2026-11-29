import { parseListPagination } from '@/features/global/utils/parse-list-pagination';
import {
  EXPIRY_LIST_SEARCH_PARAM,
  EXPIRY_LIST_VIEWS,
  EXPIRY_TRACKED_DEFAULT_SORT,
  EXPIRY_TRACKED_SORTS,
  EXPIRY_TRACKED_STATUSES,
} from '@/features/product-expiry/constants/defaults';
import type { ExpiryListQuery } from '@/features/product-expiry/types/expiry-list.types';

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? '';
}

/**
 * Reads the products/expiry list from the page's search params, with the keys the client writes
 * (`EXPIRY_LIST_QUERY_PARSERS`): `view`, `q` (search), `status`, `branch`, `sort`, `page`,
 * `pageSize`. An unknown view, status or sort falls back to the tracked view / every status / the
 * default order, and the paging follows `parseListPagination`.
 */
export function parseExpiryListParams(searchParams: Record<string, string | string[] | undefined>): ExpiryListQuery {
  const status = firstValue(searchParams.status);
  const sort = EXPIRY_TRACKED_SORTS.find((value) => value === firstValue(searchParams.sort));

  return {
    view: firstValue(searchParams.view) === EXPIRY_LIST_VIEWS.UNTRACKED ? EXPIRY_LIST_VIEWS.UNTRACKED : EXPIRY_LIST_VIEWS.TRACKED,
    search: firstValue(searchParams[EXPIRY_LIST_SEARCH_PARAM]),
    status: (EXPIRY_TRACKED_STATUSES as readonly string[]).includes(status) ? status : '',
    branchId: firstValue(searchParams.branch),
    sort: sort ?? EXPIRY_TRACKED_DEFAULT_SORT,
    ...parseListPagination(searchParams),
  };
}
