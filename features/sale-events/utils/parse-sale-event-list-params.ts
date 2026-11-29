import { parseListPagination } from '@/features/global/utils/parse-list-pagination';
import { SALE_EVENT_DEFAULT_PAGE_SIZE, SALE_EVENT_SORTS } from '@/features/sale-events/constants';
import { SaleEventStatus } from '@/features/sale-events/types';
import type { ParsedSaleEventListParams, SaleEventSort } from '@/features/sale-events/types';

function readString(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/**
 * Reads the campaigns list URL (`?search=&status=&sort=&page=&pageSize=`).
 * Unknown status or sort values fall back to "all" and the default order. The
 * paging goes through `parseListPagination`: a page size that is not one of the footer's options
 * (like an old `?pageSize=5` link) falls back to the default 10, and an invalid page to 1.
 */
export function parseSaleEventListParams(
  searchParams: Record<string, string | string[] | undefined> = {},
): ParsedSaleEventListParams {
  const search = readString(searchParams.search);
  const statusParam = readString(searchParams.status);
  const status = Object.values(SaleEventStatus).find((value) => value === statusParam);
  const sortParam = readString(searchParams.sort);
  const sort = SALE_EVENT_SORTS.find((value) => value === sortParam) as SaleEventSort | undefined;

  return {
    search,
    status,
    sort,
    ...parseListPagination(searchParams, SALE_EVENT_DEFAULT_PAGE_SIZE),
  };
}
