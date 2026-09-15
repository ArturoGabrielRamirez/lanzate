/**
 * SaleEventListSkeleton Component
 *
 * Placeholder rows shown while the sale event list RSC fetcher is loading.
 */

import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import type { SaleEventListSkeletonProps } from '@/features/sale-events/types';

export function SaleEventListSkeleton({ count = 4 }: SaleEventListSkeletonProps) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-lg border bg-card p-4"
        >
          <Skeleton className="h-4 w-[180px]" />
          <Skeleton className="h-5 w-[80px] rounded-full" />
          <Skeleton className="h-5 w-[100px] rounded-full" />
          <Skeleton className="h-5 w-[80px] rounded-full" />
          <Skeleton className="h-4 w-[90px]" />
          <Skeleton className="h-4 w-[90px]" />
          <Skeleton className="h-7 w-7 rounded-md ml-auto" />
        </div>
      ))}
    </div>
  );
}
