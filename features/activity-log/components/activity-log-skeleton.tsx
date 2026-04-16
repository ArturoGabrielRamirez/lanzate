import type { ActivityLogSkeletonProps } from '@/features/activity-log/types';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

const DEFAULT_COUNT = 5;

/**
 * ActivityLogSkeleton Component
 *
 * Fallback UI displayed inside the Suspense boundary while
 * ActivityLogFetcher is resolving. Mirrors the grid structure of
 * ActivityLogContainer so the layout does not shift once real content loads.
 *
 * Desktop grid: 2rem | 2fr | 1.5fr | 1fr | 1fr | 1fr
 */
export function ActivityLogSkeleton({ count = DEFAULT_COUNT }: ActivityLogSkeletonProps) {
  return (
    <div className="flex flex-col gap-2">
      {/* Column header skeleton */}
      <div className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr] items-center rounded-md bg-muted/30 px-3 py-2">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-3 w-16 rounded mx-auto" />
        <Skeleton className="h-3 w-14 rounded mx-auto" />
        <Skeleton className="h-3 w-16 rounded" />
        <Skeleton className="h-3 w-12 rounded mx-auto" />
      </div>

      {/* Row skeletons */}
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-md border border-border bg-card"
        >
          {/* Mobile skeleton */}
          <div className="flex items-center gap-3 px-3 py-2.5 md:hidden">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-36 rounded" />
              <Skeleton className="h-3 w-52 rounded" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>

          {/* Desktop skeleton */}
          <div className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr] items-center px-3 py-2.5">
            {/* Avatar + User + action */}
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
              <div className="flex flex-col gap-1">
                <Skeleton className="h-3.5 w-28 rounded" />
                <Skeleton className="h-3 w-36 rounded" />
              </div>
            </div>
            {/* Entity type badge */}
            <div className="flex justify-center">
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            {/* Entity ID */}
            <Skeleton className="h-3 w-20 rounded mx-2" />
            {/* Details */}
            <Skeleton className="h-3 w-32 rounded" />
            {/* Date */}
            <div className="flex justify-center">
              <Skeleton className="h-3 w-16 rounded" />
            </div>
          </div>
        </div>
      ))}

      {/* Pagination skeleton */}
      <div className="mt-4 flex items-center justify-between border-t pt-4">
        <div className="hidden md:flex items-center gap-4">
          <Skeleton className="h-4 w-40 rounded" />
          <Skeleton className="h-8 w-17.5 rounded-md" />
        </div>
        <div className="flex items-center gap-2 w-full justify-between md:w-auto">
          <Skeleton className="h-9 w-9 rounded-md" />
          <div className="flex gap-1">
            <Skeleton className="h-9 w-9 rounded-md" />
            <Skeleton className="h-9 w-9 rounded-md" />
            <Skeleton className="h-9 w-9 rounded-md" />
          </div>
          <Skeleton className="h-9 w-9 rounded-md" />
        </div>
      </div>
    </div>
  );
}
