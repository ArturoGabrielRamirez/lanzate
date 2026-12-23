import { parseListPagination } from '@/features/global/utils/parse-list-pagination';
import type { ParsedExpiryReportsParams } from '@/features/product-expiry/types/expiry-reports-ui.types';

/**
 * Reads the paging of /products/expiry/reports with `parseListPagination` (a page size that is
 * not one of the footer's options, like the old `?pageSize=25` / `5` links, falls back to the
 * default 10) and hands back the search params with `page` and `pageSize` replaced by the parsed
 * ones, for the action that loads the reports. Every other filter goes through as it came.
 */
export function parseExpiryReportsParams(
  searchParams: Record<string, string | string[] | undefined>,
): ParsedExpiryReportsParams {
  const { page, pageSize } = parseListPagination(searchParams);

  return {
    page,
    pageSize,
    query: { ...searchParams, page: String(page), pageSize: String(pageSize) },
  };
}
