/**
 * BatchListSkeleton Component
 *
 * Placeholder rows shown while the batch list RSC fetcher is loading.
 */

import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import type { BatchListSkeletonProps } from '@/features/product-expiry/types';

export function BatchListSkeleton({ count = 5 }: BatchListSkeletonProps) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-lg border bg-card p-4"
        >
          <Skeleton className="h-4 w-[160px]" />
          <Skeleton className="h-4 w-[100px]" />
          <Skeleton className="h-4 w-[80px]" />
          <Skeleton className="h-5 w-[70px] rounded-full" />
          <Skeleton className="h-4 w-[60px]" />
          <Skeleton className="h-4 w-[90px]" />
          <Skeleton className="h-4 w-[90px]" />
          <Skeleton className="h-7 w-7 rounded-md ml-auto" />
        </div>
      ))}
    </div>
  );
}
