import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Loading state of the shift detail (stage 13): the heading line and the two
 * columns of cards, in the same layout as `CashShiftDetail`. Without it the
 * route would show the parent's skeleton (the registers list).
 */
export function CashShiftDetailSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-48 rounded-[4px]" />
          <Skeleton className="h-3 w-24 rounded-[4px]" />
        </div>
        <Skeleton className="h-8 w-28 rounded-[4px]" />
      </div>
      <DetailPageLayout
        leftColumn={
          <div className="flex flex-col gap-4">
            <DetailSideCardSkeleton className="h-64" />
            <DetailSideCardSkeleton className="h-40" />
            <DetailSideCardSkeleton className="h-40" />
          </div>
        }
        rightColumn={
          <>
            <DetailSideCardSkeleton className="h-36" />
            <DetailSideCardSkeleton className="h-32" />
            <DetailSideCardSkeleton className="h-32" />
          </>
        }
      />
    </div>
  );
}
