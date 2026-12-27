import { parseListPagination } from '@/features/global/utils/parse-list-pagination';
import { ORDER_DEFAULT_PAGE_SIZE, ORDER_DEFAULT_SORT } from '@/features/sales/constants';
import type { GetOrdersFilters } from '@/features/sales/types/order-listing.types';

/**
 * Parses search parameters for the order list fetcher.
 *
 * Performs safe string-guard checks on every param before use. The paging goes through
 * `parseListPagination`: a page size that is not one of the footer's options (like an old
 * `?pageSize=5` link) falls back to the default 10, and an invalid page to 1.
 */
export function parseOrderQueryParams(
  searchParams: Record<string, string | string[] | undefined>
): Omit<GetOrdersFilters, 'storeId'> {
  const get = (key: string) => {
    const val = searchParams[key];
    return typeof val === 'string' ? val : undefined;
  };

  const sortRaw = get('sort') ?? ORDER_DEFAULT_SORT;
  const [sortBy, sortOrder] = sortRaw.split('-') as [string, 'asc' | 'desc'];

  return {
    ...parseListPagination(searchParams, ORDER_DEFAULT_PAGE_SIZE),
    search: get('search') || undefined,
    lifecycleStatus: get('lifecycleStatus') || undefined,
    channel: get('channel') || undefined,
    paymentStatus: get('paymentStatus') || undefined,
    dateFrom: get('dateFrom') || undefined,
    dateTo: get('dateTo') || undefined,
    sortBy,
    sortOrder: sortOrder === 'asc' ? 'asc' : 'desc',
  };
}
