'use client';

import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { TableSkeleton } from '@/features/global/components/table/table-skeleton';
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { BATCH_CARD_SKELETON_ROWS, BATCH_SKELETON_ROWS, BATCH_TABLE_COLUMNS } from '@/features/product-expiry/constants';
import type { BatchListSkeletonProps } from '@/features/product-expiry/types';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/** Loading state of the batches: the table on a computer, cards on a phone (like the loaded list). */
export function BatchListSkeleton({ count = BATCH_SKELETON_ROWS }: BatchListSkeletonProps) {
  const isMobile = useIsMobile();

  if (!isMobile) return <TableSkeleton columns={BATCH_TABLE_COLUMNS} rows={count} />;

  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      {Array.from({ length: Math.min(count, BATCH_CARD_SKELETON_ROWS) }).map((_, index) => (
        <BaseCard key={index} grainy rounded="md" layout="column" size="md" padding="none" divided={false}>
          <BaseCardHeader title={<Skeleton className="h-4 w-40" />} description={<Skeleton className="h-3 w-28" />} />
          <BaseCardContent>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {Array.from({ length: 5 }).map((__, cell) => (
                <div key={cell} className="flex flex-col gap-1.5">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          </BaseCardContent>
          <BaseCardFooter align="end" className="border-t border-border pt-2">
            <Skeleton className="size-7 rounded-md" />
          </BaseCardFooter>
        </BaseCard>
      ))}
    </div>
  );
}
