import { ContainerInner } from '@/features/global/components/container';
import { VariantAdminDetailSkeleton } from '@/features/products/components/admin-detail/skeletons/variant-admin-detail-skeleton';

/** Loading state of the variant detail: the same frame as the page. */
export default function VariantDetailLoading() {
  return (
    <ContainerInner className="grow pb-16">
      <VariantAdminDetailSkeleton />
    </ContainerInner>
  );
}
