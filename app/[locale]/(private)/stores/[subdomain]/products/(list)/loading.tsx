import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { ProductListSkeleton } from '@/features/products/components/product-list-skeleton';

/** Same frame as the products page; its filters need the plan limits, so they show as a toolbar skeleton. */
export default function ProductsLoading() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton />}>
      <ProductListSkeleton />
    </ListPageLayout>
  );
}
