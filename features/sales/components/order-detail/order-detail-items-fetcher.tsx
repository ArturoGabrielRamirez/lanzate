
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailItemsList } from '@/features/sales/components/order-detail/order-detail-items-list';
import type { OrderDetailItemsFetcherProps } from '@/features/sales/types/order-detail.types';
import { getLineCampaigns } from '@/features/sales/utils/line-campaigns';

export async function OrderDetailItemsFetcher({ orderId, storeId, subdomain }: OrderDetailItemsFetcherProps) {
  const result = await getOrderDetailAction(orderId, storeId);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  return (
    <OrderDetailItemsList
      items={result.payload.items}
      currency={result.payload.currency}
      subdomain={subdomain}
      campaignNames={Object.fromEntries(getLineCampaigns(result.payload.events))}
    />
  );
}
