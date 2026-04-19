import { ActivityLogColumnHeader } from '@/features/activity-log/components/activity-log-column-header';
import { ACTIVITY_LOG_DEFAULTS, ACTIVITY_LOG_SKELETON_ROWS } from '@/features/activity-log/constants';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function ActivityLogSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-6">
      <div className="flex flex-1 flex-col gap-1.5">
        <ActivityLogColumnHeader />
        <div className="flex flex-col gap-2">
          {Array.from({ length: ACTIVITY_LOG_SKELETON_ROWS }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>

      <div className="mt-auto pt-4 border-t border-border/40">
        <ListPagination
          currentPage={1}
          pageSize={ACTIVITY_LOG_DEFAULTS.PAGE_SIZE}
          totalItems={0}
          isLoading={true}
        />
      </div>
    </div>
  );
}
