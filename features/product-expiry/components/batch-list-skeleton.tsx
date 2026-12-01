import { IndustrialTableShell } from '@/features/global/components/industrial-table';
import { BATCH_SKELETON_ROWS } from '@/features/product-expiry/constants';
import type { BatchListSkeletonProps } from '@/features/product-expiry/types';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/** Loading state of the batches: the industrial table frame with its rows, like the loaded list. */
export function BatchListSkeleton({ count = BATCH_SKELETON_ROWS }: BatchListSkeletonProps) {
  return (
    <IndustrialTableShell>
      <div aria-hidden="true" className="flex flex-col divide-y divide-border">
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="flex min-h-17 items-center gap-3 px-4 py-3">
            <Skeleton className="size-10 shrink-0 rounded-md" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-5 w-16 shrink-0" />
          </div>
        ))}
      </div>
    </IndustrialTableShell>
  );
}
