import { getActivityLogsAction } from '@/features/activity-log/actions';
import { ActivityLogContainer } from '@/features/activity-log/components/activity-log-container';
import type { ActivityLogFetcherProps } from '@/features/activity-log/types';
import { parseActivityLogParams } from '@/features/activity-log/utils';
import { ErrorState } from '@/features/global/components/error-state/error-state';

/**
 * ActivityLogFetcher Component
 *
 * Async Server Component that parses URL search params, calls the
 * getActivityLogsAction, and renders ActivityLogContainer with initial
 * data. Designed to be wrapped in a <Suspense> boundary.
 *
 * On error, renders the global ErrorState with a retry button.
 */
export async function ActivityLogFetcher({
  storeId,
  subdomain,
  searchParams,
}: ActivityLogFetcherProps) {
  const { search, entityType, dateFrom, dateTo, page, pageSize } =
    parseActivityLogParams(searchParams);

  const result = await getActivityLogsAction({
    storeId,
    search: search || undefined,
    entityType: entityType || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page,
    pageSize,
  });

  if (result.hasError || !result.payload) {
    return <ErrorState />;
  }

  return (
    <ActivityLogContainer
      initialEntries={result.payload.entries}
      initialTotal={result.payload.total}
      storeId={storeId}
      subdomain={subdomain}
    />
  );
}
