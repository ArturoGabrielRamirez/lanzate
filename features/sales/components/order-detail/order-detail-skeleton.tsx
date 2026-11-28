import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSummaryCardSkeleton } from '@/features/global/components/detail-summary-card';
import { DetailRowsSkeleton } from '@/features/global/components/details-card/detail-rows-skeleton';
import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import { DetailsCardSkeleton } from '@/features/global/components/details-card/details-card-skeleton';
import {
  ORDER_ACTIONS_SKELETON_CLASSNAME,
  ORDER_DETAIL_SKELETON_SECTIONS,
  ORDER_FULFILLMENT_SKELETON_CLASSNAME,
  ORDER_ITEMS_SKELETON_ROWS,
  ORDER_PAYMENTS_SKELETON_CLASSNAME,
  ORDER_PICKUP_SKELETON_CLASSNAME,
} from '@/features/sales/constants';

/** Whole order detail page while it loads, in the same layout as OrderDetailContent. */
export function OrderDetailSkeleton() {
  return (
    <DetailPageLayout
      topSection={<DetailSummaryCardSkeleton />}
      leftColumn={<DetailsCardSkeleton tiles={4} sections={ORDER_DETAIL_SKELETON_SECTIONS} subheader={false} />}
      rightColumn={
        <>
          <DetailSideCardSkeleton className={ORDER_FULFILLMENT_SKELETON_CLASSNAME} />
          <DetailSideCardSkeleton className={ORDER_PAYMENTS_SKELETON_CLASSNAME} />
          <DetailSideCardSkeleton className={ORDER_PICKUP_SKELETON_CLASSNAME} />
          <DetailSideCardSkeleton className={ORDER_ACTIONS_SKELETON_CLASSNAME} />
        </>
      }
      bottomSection={<DetailRowsSkeleton rows={ORDER_ITEMS_SKELETON_ROWS} />}
    />
  );
}
