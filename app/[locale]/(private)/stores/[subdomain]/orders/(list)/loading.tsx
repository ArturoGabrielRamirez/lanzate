import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout';
import { ListToolbarSkeleton } from '@/features/global/components/list-skeleton/list-toolbar-skeleton';
import { OrderListSkeleton } from '@/features/sales/components/order-list-skeleton';

/**
 * Same frame as the orders page while its access check runs: the toolbar slots (search, Filters,
 * the Orders / Withdrawals switch and "Nueva venta") and the orders table with its footer.
 */
export default function OrdersLoading() {
  return (
    <ListPageLayout toolbar={<ListToolbarSkeleton trailingActions={1} />}>
      <OrderListSkeleton />
    </ListPageLayout>
  );
}
