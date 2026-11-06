import { DetailRowsSkeleton } from '@/features/global/components/details-card/detail-rows-skeleton';
import { PRODUCT_VARIANTS_SKELETON_ROWS } from '@/features/products/constants';

/** Skeleton for the variants list of the admin detail pages. */
export function ProductAdminVariantsSkeleton() {
  return <DetailRowsSkeleton rows={PRODUCT_VARIANTS_SKELETON_ROWS} />;
}
