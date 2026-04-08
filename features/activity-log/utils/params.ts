import {
  ACTIVITY_LOG_DEFAULTS,
  ACTIVITY_LOG_LIMIT_OPTIONS,
} from '@/features/activity-log/constants';
import type { ParsedActivityLogParams } from '@/features/activity-log/types';

/**
 * Parses search parameters for the activity log viewer page.
 *
 * Performs safe string-guard checks on every param before use,
 * following the same pattern as parseProductQueryParams.
 */
export function parseActivityLogParams(
  searchParams: Record<string, string | string[] | undefined>,
): ParsedActivityLogParams {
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

  const limitParam =
    typeof searchParams.limit === 'string'
      ? parseInt(searchParams.limit, 10)
      : ACTIVITY_LOG_DEFAULTS.LIMIT;

  const limit = (ACTIVITY_LOG_LIMIT_OPTIONS as readonly number[]).includes(limitParam)
    ? limitParam
    : ACTIVITY_LOG_DEFAULTS.LIMIT;

  return {
    entityType,
    dateFrom,
    dateTo,
    limit,
  };
}
