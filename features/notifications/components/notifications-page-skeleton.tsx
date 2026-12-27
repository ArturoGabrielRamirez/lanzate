import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { DEFAULT_PAGE_SIZE } from '@/features/global/constants';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function NotificationsPageSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-32" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-28 rounded-[4px]" />
          <Skeleton className="h-8 w-36 rounded-[4px]" />
        </div>
      </div>

      <IndustrialTableShell>
        <div className="flex flex-col divide-y divide-border">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-4">
              <Skeleton className="h-9 w-9 shrink-0 rounded-md" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-3 w-16 shrink-0" />
            </div>
          ))}
        </div>
      </IndustrialTableShell>

      <div className="mt-auto pt-4 border-t border-border/40">
        <ListPagination currentPage={1} pageSize={DEFAULT_PAGE_SIZE} totalItems={0} isLoading={true} />
      </div>
    </div>
  );
}
