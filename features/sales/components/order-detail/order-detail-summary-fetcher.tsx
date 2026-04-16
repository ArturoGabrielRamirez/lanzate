import { notFound } from 'next/navigation';

import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailSummary } from '@/features/sales/components/order-detail/order-detail-summary';
import type { OrderDetailSummaryFetcherProps } from '@/features/sales/types/order-detail.types';


export async function OrderDetailSummaryFetcher({ orderId, storeId, subdomain }: OrderDetailSummaryFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFound();

  return <OrderDetailSummary order={result.payload} subdomain={subdomain} />;
}
