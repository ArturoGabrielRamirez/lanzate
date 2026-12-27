import { ACTIVITY_LOG_DEFAULTS } from '@/features/activity-log/constants';
import type { ParsedActivityLogParams } from '@/features/activity-log/types';
import { parseListPagination } from '@/features/global/utils/parse-list-pagination';

/**
 * Parses search parameters for the activity log viewer page.
 *
 * Performs safe string-guard checks on every param before use. The paging goes through
 * `parseListPagination`: a page size that is not one of the footer's options (like an old
 * `?pageSize=5` link) falls back to the default 10, and an invalid page to 1.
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

  const { page, pageSize } = parseListPagination(searchParams, ACTIVITY_LOG_DEFAULTS.PAGE_SIZE);

  return {
    search,
    entityType,
    dateFrom,
    dateTo,
    page,
    pageSize,
  };
}
