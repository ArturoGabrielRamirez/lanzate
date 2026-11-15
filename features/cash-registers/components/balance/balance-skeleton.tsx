import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Loading state of the balance (stage 17): the title line, the filters, the
 * chips and the cards of the cash flow, in the same layout as
 * `BalancePageContent`. Without it the route would show the Analíticas skeleton.
 */
export function BalanceSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-5 w-44 rounded-[4px]" />
          <Skeleton className="h-3 w-32 rounded-[4px]" />
        </div>
        <Skeleton className="h-8 w-32 rounded-[4px]" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-9 w-32 rounded-[4px]" />
        <Skeleton className="h-9 w-32 rounded-[4px]" />
        <Skeleton className="h-9 w-44 rounded-[4px]" />
        <Skeleton className="h-9 w-44 rounded-[4px]" />
        <Skeleton className="h-9 w-44 rounded-[4px]" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-7 w-28 rounded-[4px]" />
        <Skeleton className="h-7 w-24 rounded-[4px]" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DetailSideCardSkeleton className="h-56" />
        <DetailSideCardSkeleton className="h-56" />
        <DetailSideCardSkeleton className="h-40" />
        <DetailSideCardSkeleton className="h-40" />
      </div>
      <DetailSideCardSkeleton className="h-40" />
    </div>
  );
}
