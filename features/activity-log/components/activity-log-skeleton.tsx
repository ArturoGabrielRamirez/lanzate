import { ActivityLogColumnHeader } from '@/features/activity-log/components/activity-log-column-header';
import { ACTIVITY_LOG_ROW_GRID_CLASSNAME, ACTIVITY_LOG_SKELETON_ROWS } from '@/features/activity-log/constants';
import type { ActivityLogSkeletonProps } from '@/features/activity-log/types';
import { ListFooter } from '@/features/global/components/list-footer/list-footer';
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants/pagination.constants';

/**
 * Loading state of the history page: the page frame with the same toolbar slots (search, the
 * Filters button and "Exportar CSV"; no primary action on this route), the activity table and the
 * footer in its loading shape. Inside the page (`toolbar` off) only the table and the footer are
 * drawn, since the toolbar is outside the Suspense and already there.
 */
export function ActivityLogSkeleton({ toolbar = true }: ActivityLogSkeletonProps) {
  const list = (
    <ListSkeleton
      header={<ActivityLogColumnHeader />}
      rows={ACTIVITY_LOG_SKELETON_ROWS}
      gridClassName={ACTIVITY_LOG_ROW_GRID_CLASSNAME}
      columns={6}
      pagination={<ListFooter currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading />}
    />
  );

  if (!toolbar) return list;

  return <ListPageLayout toolbar={<ListToolbarSkeleton primaryAction={false} trailingActions={1} />}>{list}</ListPageLayout>;
}
