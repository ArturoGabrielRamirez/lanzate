import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import type { ActivityLogSkeletonProps } from '@/features/activity-log/types';

const DEFAULT_COUNT = 5;

/**
 * ActivityLogSkeleton Component
 *
 * Fallback UI displayed inside the Suspense boundary while
 * ActivityLogFetcher is resolving. Each row mimics the visual
 * structure of ActivityLogEntryCard so the layout does not shift
 * once the real content loads.
 */
export function ActivityLogSkeleton({ count = DEFAULT_COUNT }: ActivityLogSkeletonProps) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
        >
          {/* Avatar circle */}
          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />

          {/* Main content block */}
          <div className="flex flex-1 flex-col gap-1.5">
            {/* User name + action label */}
            <Skeleton className="h-3.5 w-48 rounded" />
            {/* Details string */}
            <Skeleton className="h-3 w-64 rounded" />
          </div>

          {/* Entity type badge */}
          <Skeleton className="h-5 w-16 rounded-full" />

          {/* Timestamp */}
          <Skeleton className="h-3 w-20 rounded" />
        </div>
      ))}
    </div>
  );
}
