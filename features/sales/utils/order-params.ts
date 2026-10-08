import { ORDER_DEFAULT_PAGE_SIZE, ORDER_DEFAULT_SORT } from '@/features/sales/constants';
import type { GetOrdersFilters } from '@/features/sales/types/order-listing.types';

/**
 * Parses search parameters for the order list fetcher.
 *
 * Performs safe string-guard checks on every param before use.
 */
export function parseOrderQueryParams(
  searchParams: Record<string, string | string[] | undefined>
): Omit<GetOrdersFilters, 'storeId'> {
  const get = (key: string) => {
    const val = searchParams[key];
    return typeof val === 'string' ? val : undefined;
  };

  const pageRaw = get('page');
  const page = pageRaw ? parseInt(pageRaw, 10) : 1;
  const pageSizeRaw = get('pageSize');
  const pageSize = pageSizeRaw ? parseInt(pageSizeRaw, 10) : ORDER_DEFAULT_PAGE_SIZE;
  const sortRaw = get('sort') ?? ORDER_DEFAULT_SORT;
  const [sortBy, sortOrder] = sortRaw.split('-') as [string, 'asc' | 'desc'];

  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : ORDER_DEFAULT_PAGE_SIZE,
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
