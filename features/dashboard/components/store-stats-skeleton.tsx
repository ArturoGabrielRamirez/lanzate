/**
 * Store Stats Skeleton Component
 *
 * Loading skeleton for the StoreStats component: the section header and the grid of store
 * cards (with the "new store" and Navi cards), in the same frame as the loaded section.
 */

import type { StoreStatsSkeletonProps } from '@/features/dashboard/types';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { StoreCardsSkeleton } from '@/features/stores/components/store-cards-skeleton';

export function StoreStatsSkeleton({ storeCards }: StoreStatsSkeletonProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="mb-2 flex items-center justify-between">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-14" />
      </div>
      <StoreCardsSkeleton storeCards={storeCards} showNaviCard />
    </div>
  );
}
