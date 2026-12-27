import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSummaryCardSkeleton } from '@/features/global/components/detail-summary-card';
import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';

/**
 * Loading state of the shift detail (stage 13): the summary card and the two
 * columns of cards, in the same layout as `CashShiftDetail`. Without it the
 * route would show the parent's skeleton (the registers list).
 */
export function CashShiftDetailSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <DetailPageLayout
        topSection={<DetailSummaryCardSkeleton />}
        leftColumn={
          <div className="flex flex-col gap-4">
            <DetailSideCardSkeleton className="h-64" />
            <DetailSideCardSkeleton className="h-40" />
            <DetailSideCardSkeleton className="h-40" />
          </div>
        }
        rightColumn={
          <>
            <DetailSideCardSkeleton className="h-32" />
            <DetailSideCardSkeleton className="h-32" />
          </>
        }
      />
    </div>
  );
}
