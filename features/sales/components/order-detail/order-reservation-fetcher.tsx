import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderReservationCard } from '@/features/sales/components/order-detail/order-reservation-card';
import { getOrderReservationDeadlineData } from '@/features/sales/data/get-order-reservation-deadline.data';
import type { OrderReservationFetcherProps } from '@/features/sales/types/order-detail.types';

/** Shown only for an open online order with a balance whose stock is held until a deadline (block 3). */
export async function OrderReservationFetcher({ orderId, storeId, canUpdateOrders }: OrderReservationFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);
  if (result.hasError || !result.payload) return null;

  const order = result.payload;
  if (order.channel !== 'STOREFRONT' || order.lifecycleStatus !== 'OPEN' || order.paidTotal >= order.total) return null;

  const deadline = await getOrderReservationDeadlineData(orderId);
  if (!deadline.expiresAt) return null;

  return (
    <OrderReservationCard
      orderId={orderId}
      expiresAt={deadline.expiresAt.toISOString()}
      expired={deadline.expired}
      canUpdateOrders={canUpdateOrders}
    />
  );
}
