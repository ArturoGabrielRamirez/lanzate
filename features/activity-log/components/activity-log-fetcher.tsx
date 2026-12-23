import { unstable_rethrow } from 'next/navigation';

import { ActivityLogContainer } from '@/features/activity-log/components/activity-log-container';
import type { ActivityLogFetcherProps, LoadedActivityLogPage } from '@/features/activity-log/types';
import { loadActivityLogPage } from '@/features/activity-log/utils/load-activity-log-page';
import { ErrorState } from '@/features/global/components/error-state/error-state';

/**
 * ActivityLogFetcher Component
 *
 * Async Server Component that reads the list URL (search, type, dates, page, page size), loads
 * that page of activity (`loadActivityLogPage`: valid page sizes only, a stale page clamped to the
 * last one) and renders ActivityLogContainer with it and the effective page. Designed to be
 * wrapped in a <Suspense> boundary.
 *
 * On error, renders the global ErrorState with a retry button.
 */
export async function ActivityLogFetcher({ storeId, subdomain, searchParams }: ActivityLogFetcherProps) {
  let loaded: LoadedActivityLogPage;
  try {
    loaded = await loadActivityLogPage(storeId, searchParams);
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState />;
  }

  return (
    <ActivityLogContainer
      initialEntries={loaded.entries}
      initialTotal={loaded.total}
      page={loaded.page}
      pageSize={loaded.pageSize}
      subdomain={subdomain}
    />
  );
}
