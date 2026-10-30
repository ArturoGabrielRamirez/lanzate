import { ContainerInner } from '@/features/global/components/container';
import { ProductAdminDetailSkeleton } from '@/features/products/components/admin-detail/skeletons/product-admin-detail-skeleton';

/** Loading state of the product detail: the same frame as the page. */
export default function ProductDetailLoading() {
  return (
    <ContainerInner className="grow">
      <ProductAdminDetailSkeleton />
    </ContainerInner>
  );
}
