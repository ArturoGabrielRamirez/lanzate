import { ContainerInner } from '@/features/global/components/container';
import { OrderFilters } from '@/features/sales/components/order-filters';
import { OrderListSkeleton } from '@/features/sales/components/order-list-skeleton';

/** Same frame as the orders page: its filters and the list, which shows its own loading state. */
export default function OrdersLoading() {
  return (
    <ContainerInner className="grow flex flex-col gap-4">
      <OrderFilters />
      <OrderListSkeleton />
    </ContainerInner>
  );
}
