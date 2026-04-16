import { notFound } from 'next/navigation';

import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailPaymentsList } from '@/features/sales/components/order-detail/order-detail-payments-list';
import type { OrderDetailPaymentsFetcherProps } from '@/features/sales/types/order-detail.types';

export async function OrderDetailPaymentsFetcher({ orderId, storeId }: OrderDetailPaymentsFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

  return (
    <OrderDetailPaymentsList
      payments={result.payload.payments}
      currency={result.payload.currency}
      orderId={orderId}
      orderLifecycleStatus={result.payload.lifecycleStatus}
      orderPaymentStatus={result.payload.paymentStatus}
      total={result.payload.total}
      paidTotal={result.payload.paidTotal}
    />
  );
}
