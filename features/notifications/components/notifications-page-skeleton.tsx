import { ListPagination } from '@/features/global/components/pagination/list-pagination';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function NotificationsPageSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-280px)] w-full flex-col gap-4">
      <Skeleton className="h-8 w-40" />
      <div className="flex flex-1 flex-col gap-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>

      <div className="mt-auto pt-4 border-t border-border/40">
        <ListPagination currentPage={1} pageSize={20} totalItems={0} isLoading={true} />
      </div>
    </div>
  );
}
