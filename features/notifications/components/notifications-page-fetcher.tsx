import { ErrorState } from '@/features/global/components/error-state/error-state';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '@/features/global/constants';
import { getNotificationsPageAction } from '@/features/notifications/actions/get-notifications-page.action';
import { NotificationsPageContainer } from '@/features/notifications/components/notifications-page-container';
import type { NotificationCategory } from '@/features/notifications/types/notification.types';

export interface NotificationsPageFetcherProps {
  searchParams: { page?: string; pageSize?: string; category?: string };
}

export async function NotificationsPageFetcher({ searchParams }: NotificationsPageFetcherProps) {
  const pageRaw = parseInt(searchParams.page ?? '1', 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const pageSizeRaw = parseInt(searchParams.pageSize ?? String(DEFAULT_PAGE_SIZE), 10);
  const pageSize = (PAGE_SIZE_OPTIONS as readonly string[]).includes(String(pageSizeRaw)) ? pageSizeRaw : DEFAULT_PAGE_SIZE;

  const category: NotificationCategory =
    searchParams.category === 'account' || searchParams.category === 'operational'
      ? searchParams.category
      : 'all';

  const result = await getNotificationsPageAction({ page, pageSize, category });

  if (result.hasError || !result.payload) {
    return <ErrorState />;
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
