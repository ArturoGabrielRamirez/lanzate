import {
  SALE_EVENT_DEFAULT_PAGE,
  SALE_EVENT_DEFAULT_PAGE_SIZE,
  SALE_EVENT_SORTS,
} from '@/features/sale-events/constants';
import { SaleEventStatus } from '@/features/sale-events/types';
import type { ParsedSaleEventListParams, SaleEventSort } from '@/features/sale-events/types';

function readString(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function readPositiveInt(value: string | string[] | undefined, fallback: number): number {
  const parsed = typeof value === 'string' ? parseInt(value, 10) : NaN;
  return !isNaN(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Reads the campaigns list URL (`?search=&status=&sort=&page=&pageSize=`).
 * Unknown status or sort values fall back to "all" and the default order, and
 * a missing or invalid page or page size to the defaults.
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
    page: readPositiveInt(searchParams.page, SALE_EVENT_DEFAULT_PAGE),
    pageSize: readPositiveInt(searchParams.pageSize, SALE_EVENT_DEFAULT_PAGE_SIZE),
  };
}
