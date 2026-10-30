import { ActivityLogColumnHeader } from '@/features/activity-log/components/activity-log-column-header';
import { ACTIVITY_LOG_DEFAULTS, ACTIVITY_LOG_SKELETON_ROWS } from '@/features/activity-log/constants';
import { ListSkeleton } from '@/features/global/components/list-skeleton/list-skeleton';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';

export function ActivityLogSkeleton() {
  return (
    <ListSkeleton
      header={<ActivityLogColumnHeader />}
      rows={ACTIVITY_LOG_SKELETON_ROWS}
      pagination={
        <ListPagination
          currentPage={1}
          pageSize={ACTIVITY_LOG_DEFAULTS.PAGE_SIZE}
          totalItems={0}
          isLoading={true}
        />
      }
    />
  );
}
