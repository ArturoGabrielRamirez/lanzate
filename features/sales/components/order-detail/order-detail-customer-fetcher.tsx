
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailCustomer } from '@/features/sales/components/order-detail/order-detail-customer';
import type { OrderDetailCustomerFetcherProps } from '@/features/sales/types/order-detail.types';


export async function OrderDetailCustomerFetcher({ orderId, storeId, subdomain: _subdomain }: OrderDetailCustomerFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return <OrderDetailCustomer order={result.payload} />;
}
