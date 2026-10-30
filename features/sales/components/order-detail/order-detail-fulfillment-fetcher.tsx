
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailFulfillment } from '@/features/sales/components/order-detail/order-detail-fulfillment';
import type { OrderDetailFulfillmentFetcherProps } from '@/features/sales/types/order-detail.types';


export async function OrderDetailFulfillmentFetcher({ orderId, storeId, subdomain }: OrderDetailFulfillmentFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <OrderDetailFulfillment
      fulfillments={result.payload.fulfillments}
      subdomain={subdomain}
    />
  );
}
