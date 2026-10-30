
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderStatusTimeline } from '@/features/sales/components/order-detail/order-status-timeline';
import type { OrderDetailTimelineFetcherProps } from '@/features/sales/types/order-detail.types';
import { toIso } from '@/features/sales/utils';

export async function OrderDetailTimelineFetcher({ orderId, storeId }: OrderDetailTimelineFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const { events, lifecycleStatus, paymentStatus, channel, createdAt, completedAt, fulfillments } = result.payload;

  return (
    <OrderStatusTimeline
      events={events}
      lifecycleStatus={lifecycleStatus}
      paymentStatus={paymentStatus}
      channel={channel}
      createdAt={createdAt instanceof Date ? createdAt.toISOString() : String(createdAt)}
      completedAt={toIso(completedAt)}
      fulfillments={fulfillments.map((f) => ({
        type: f.type,
        status: f.status,
        completedAt: toIso(f.completedAt),
      }))}
    />
  );
}
