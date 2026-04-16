import { getActivityLogsAction } from '@/features/activity-log/actions';
import { ActivityLogContainer } from '@/features/activity-log/components/activity-log-container';
import type { ActivityLogFetcherProps } from '@/features/activity-log/types';
import { parseActivityLogParams } from '@/features/activity-log/utils';

/**
 * ActivityLogFetcher Component
 *
 * Async Server Component that parses URL search params, calls the
 * getActivityLogsAction, and renders ActivityLogContainer with initial
 * data. Designed to be wrapped in a <Suspense> boundary.
 *
 * On error, renders an inline error card matching the ProductListFetcher
 * error-display pattern.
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
    return (
      <div className="container mx-auto py-8">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-destructive">
            Failed to load activity log. Please try again.
          </p>
        </div>
      </div>
    );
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
