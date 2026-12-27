import { DetailPageLayout } from '@/features/global/components/detail-page-layout';
import { DetailSummaryCardSkeleton } from '@/features/global/components/detail-summary-card';
import { ProductAdminImagesSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-images-skeleton';
import { ProductAdminInfoSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-info-skeleton';
import { ProductAdminVariantsSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-variants-skeleton';
import { PRODUCT_TABS_SKELETON_COUNT } from '@/features/products/constants';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/** Whole product detail page while it loads: details card, images and summary, tabs and variants. */
export function ProductAdminDetailSkeleton() {
  return (
    <DetailPageLayout
      topSection={<DetailSummaryCardSkeleton />}
      leftColumn={<ProductAdminInfoSkeleton />}
      rightColumn={<ProductAdminImagesSkeleton />}
      bottomSection={
        <div className="flex flex-col gap-4">
          <div className="flex gap-4 border-b border-border px-4 py-3.5">
            {Array.from({ length: PRODUCT_TABS_SKELETON_COUNT }).map((_, index) => (
              <Skeleton key={index} className="h-4 w-28" />
            ))}
          </div>
          <ProductAdminVariantsSkeleton />
        </div>
      }
    />
  );
}
