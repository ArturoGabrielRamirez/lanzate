import { DetailSideCardSkeleton } from '@/features/global/components/details-card/detail-side-card-skeleton';
import {
  PRODUCT_IMAGES_SKELETON_CLASSNAME,
  PRODUCT_SUMMARY_SKELETON_CLASSNAME,
} from '@/features/products/constants';

/** Skeleton for the images card and the summary card beside the product details. */
export function ProductAdminImagesSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <DetailSideCardSkeleton className={PRODUCT_IMAGES_SKELETON_CLASSNAME} />
      <DetailSideCardSkeleton className={PRODUCT_SUMMARY_SKELETON_CLASSNAME} />
    </div>
  );
}
