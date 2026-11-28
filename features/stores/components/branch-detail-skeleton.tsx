import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSummaryCardSkeleton } from '@/features/global/components/detail-summary-card';
import { DetailRowsSkeleton } from '@/features/global/components/details-card/detail-rows-skeleton';
import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import { DetailsCardSkeleton } from '@/features/global/components/details-card/details-card-skeleton';
import {
  BRANCH_ACTIONS_SKELETON_CLASSNAME,
  BRANCH_ACTIVITY_SKELETON_ROWS,
  BRANCH_DETAIL_SKELETON_SECTIONS,
  BRANCH_EMPLOYEES_SKELETON_CLASSNAME,
  BRANCH_HERO_SKELETON_CLASSNAME,
} from '@/features/stores/constants';

/** Whole branch detail page while it loads, in the same layout as BranchDetailContent. */
export function BranchDetailSkeleton() {
  return (
    <DetailPageLayout
      topSection={<DetailSummaryCardSkeleton />}
      leftColumn={<DetailsCardSkeleton tiles={3} sections={BRANCH_DETAIL_SKELETON_SECTIONS} subheader={false} />}
      rightColumn={
        <>
          <DetailSideCardSkeleton className={BRANCH_HERO_SKELETON_CLASSNAME} />
          <DetailSideCardSkeleton className={BRANCH_EMPLOYEES_SKELETON_CLASSNAME} />
          <DetailSideCardSkeleton className={BRANCH_ACTIONS_SKELETON_CLASSNAME} />
        </>
      }
      bottomSection={<DetailRowsSkeleton rows={BRANCH_ACTIVITY_SKELETON_ROWS} />}
    />
  );
}
