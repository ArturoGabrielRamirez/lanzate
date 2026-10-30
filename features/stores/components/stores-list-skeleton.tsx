/**
 * Stores List Skeleton Component
 *
 * Loading skeleton for the StoresList component: the section header and the grid of store
 * cards plus the "new store" card.
 */

import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { StoreCardsSkeleton } from '@/features/stores/components/store-cards-skeleton';
import type { StoresListSkeletonProps } from '@/features/stores/types';

export function StoresListSkeleton({ storeCards }: StoresListSkeletonProps) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Skeleton className="h-3 w-28" />
      </div>
      <StoreCardsSkeleton storeCards={storeCards} />
    </div>
  );
}
