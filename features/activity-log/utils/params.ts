import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import type { ParsedActivityLogParams } from '@/features/activity-log/types';
import { PAGE_SIZE_OPTIONS } from '@/features/global/constants';

/**
 * Parses search parameters for the activity log viewer page.
 *
 * Performs safe string-guard checks on every param before use,
 * following the same pattern as parseProductQueryParams.
 */
export function parseActivityLogParams(
  searchParams: Record<string, string | string[] | undefined>,
): ParsedActivityLogParams {
  const search =
    typeof searchParams.search === 'string'
      ? searchParams.search
      : ACTIVITY_LOG_DEFAULTS.SEARCH;

  const entityType =
    typeof searchParams.entityType === 'string'
      ? searchParams.entityType
      : ACTIVITY_LOG_DEFAULTS.ENTITY_TYPE;

  const dateFrom =
    typeof searchParams.dateFrom === 'string'
      ? searchParams.dateFrom
      : ACTIVITY_LOG_DEFAULTS.DATE_FROM;

  const dateTo =
    typeof searchParams.dateTo === 'string'
      ? searchParams.dateTo
      : ACTIVITY_LOG_DEFAULTS.DATE_TO;

  const pageParam =
    typeof searchParams.page === 'string'
      ? parseInt(searchParams.page, 10)
      : ACTIVITY_LOG_DEFAULTS.PAGE;

  const page =
    !isNaN(pageParam) && pageParam > 0 ? pageParam : ACTIVITY_LOG_DEFAULTS.PAGE;

  const pageSizeParam =
    typeof searchParams.pageSize === 'string'
      ? parseInt(searchParams.pageSize, 10)
      : ACTIVITY_LOG_DEFAULTS.PAGE_SIZE;

  const pageSize = (PAGE_SIZE_OPTIONS as readonly string[]).includes(String(pageSizeParam))
    ? pageSizeParam
    : ACTIVITY_LOG_DEFAULTS.PAGE_SIZE;

  return {
    search,
    entityType,
    dateFrom,
    dateTo,
    page,
    pageSize,
  };
}
