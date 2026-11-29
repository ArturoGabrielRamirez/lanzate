import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/features/global/constants/pagination.constants';
import type { ParsedListPagination } from '@/features/global/types/pagination';

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads `page` and `pageSize` from a list page's search params.
 * `page` must be an integer >= 1; `pageSize` must be one of `PAGE_SIZE_OPTIONS`.
 */
export function parseListPagination(
  searchParams: Record<string, string | string[] | undefined>,
  defaultPageSize?: number,
): ParsedListPagination {
  const rawPage = firstValue(searchParams.page);
  const parsedPage = rawPage !== undefined && /^\d+$/.test(rawPage) ? parseInt(rawPage, 10) : NaN;
  const page = parsedPage >= 1 ? parsedPage : 1;

  const rawPageSize = firstValue(searchParams.pageSize);
  const pageSize =
    rawPageSize !== undefined && (PAGE_SIZE_OPTIONS as readonly string[]).includes(rawPageSize)
      ? parseInt(rawPageSize, 10)
      : (defaultPageSize ?? DEFAULT_PAGE_SIZE);

  return { page, pageSize };
}
