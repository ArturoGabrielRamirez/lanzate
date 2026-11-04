import { ContainerInner } from '@/features/global/components/container';
import { OrderDetailSkeleton } from '@/features/sales/components/order-detail/order-detail-skeleton';

/** Loading state of the order detail: the same frame as the page. */
export default function OrderDetailLoading() {
  return (
    <ContainerInner className="grow">
      <OrderDetailSkeleton />
    </ContainerInner>
  );
}
