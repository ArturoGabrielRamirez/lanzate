import { ContainerInner } from '@/features/global/components/container';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';

/** Same frame as the products page; its filters need the plan limits, so they show as a toolbar skeleton. */
export default function ProductsLoading() {
  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <ListToolbarSkeleton />
      <ProductListSkeleton />
    </ContainerInner>
  );
}
