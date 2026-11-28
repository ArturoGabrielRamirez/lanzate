import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSummaryCardSkeleton } from '@/features/global/components/detail-summary-card';
import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import { DetailsCardSkeleton } from '@/features/global/components/details-card/details-card-skeleton';
import { ProductAdminVariantsSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton';
import {
  VARIANT_ACTIONS_SKELETON_CLASSNAME,
  VARIANT_DETAIL_SKELETON_SECTIONS,
  VARIANT_IMAGES_SKELETON_CLASSNAME,
} from '@/features/products/constants';

/** Whole variant detail page while it loads: details card, images and actions, sibling variants. */
export function VariantAdminDetailSkeleton() {
  return (
    <DetailPageLayout
      topSection={<DetailSummaryCardSkeleton />}
      leftColumn={<DetailsCardSkeleton tiles={3} sections={VARIANT_DETAIL_SKELETON_SECTIONS} subheader={false} />}
      rightColumn={
        <>
          <DetailSideCardSkeleton className={VARIANT_IMAGES_SKELETON_CLASSNAME} />
          <DetailSideCardSkeleton className={VARIANT_ACTIONS_SKELETON_CLASSNAME} />
        </>
      }
      bottomSection={<ProductAdminVariantsSkeleton />}
    />
  );
}
