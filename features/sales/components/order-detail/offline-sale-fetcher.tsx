import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OfflineSaleAlert } from '@/features/sales/components/order-detail/offline-sale-alert';
import type { OfflineSaleFetcherProps } from '@/features/sales/types/order-detail.types';
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info';

export async function OfflineSaleFetcher({ orderId, storeId }: OfflineSaleFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);
  if (result.hasError || !result.payload) return null;

  const info = getOfflineSaleInfo(result.payload.events);
  if (!info) return null;

  return <OfflineSaleAlert info={info} currency={result.payload.currency} />;
}
