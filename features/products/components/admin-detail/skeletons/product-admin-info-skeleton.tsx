import { DetailsCardSkeleton } from '@/features/global/components/details-card/details-card-skeleton';
import { PRODUCT_DETAIL_SKELETON_SECTIONS } from '@/features/products/constants';

/** Skeleton for the product details card of the admin detail page. */
export function ProductAdminInfoSkeleton() {
  return <DetailsCardSkeleton sections={PRODUCT_DETAIL_SKELETON_SECTIONS} subheader={false} />;
}
