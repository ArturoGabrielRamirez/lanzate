import { getNotificationsPageAction } from '@/features/notifications/actions/get-notifications-page.action';
import { NotificationsPageContainer } from '@/features/notifications/components/notifications-page-container';
import type { NotificationCategory } from '@/features/notifications/types/notification.types';

const DEFAULT_PAGE_SIZE = 20;

export interface NotificationsPageFetcherProps {
  searchParams: { page?: string; pageSize?: string; category?: string };
}

export async function NotificationsPageFetcher({ searchParams }: NotificationsPageFetcherProps) {
  const pageRaw = parseInt(searchParams.page ?? '1', 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const pageSizeRaw = parseInt(searchParams.pageSize ?? String(DEFAULT_PAGE_SIZE), 10);
  const pageSize = [10, 20, 50].includes(pageSizeRaw) ? pageSizeRaw : DEFAULT_PAGE_SIZE;

  const category: NotificationCategory =
    searchParams.category === 'account' || searchParams.category === 'operational'
      ? searchParams.category
      : 'all';

  const result = await getNotificationsPageAction({ page, pageSize, category });

  if (result.hasError || !result.payload) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
        <p className="text-destructive">Failed to load notifications. Please try again.</p>
      </div>
    );
  }

  return (
    <NotificationsPageContainer
      initialEntries={result.payload.entries}
      initialTotal={result.payload.total}
      page={page}
      pageSize={pageSize}
    />
  );
}
