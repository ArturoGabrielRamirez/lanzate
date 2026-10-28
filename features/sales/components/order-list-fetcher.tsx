import { getTranslations } from 'next-intl/server';

import { ErrorState } from '@/features/global/components/error-state/error-state';
import { getStoreOrdersAction } from '@/features/sales/actions/get-store-orders.action';
import { OrderListContainer } from '@/features/sales/components/order-list-container';
import type { OrderListFetcherProps } from '@/features/sales/types/order-listing.types';
import { parseOrderQueryParams } from '@/features/sales/utils';


export async function OrderListFetcher({ storeId, subdomain, searchParams }: OrderListFetcherProps) {
  const filters = parseOrderQueryParams(searchParams);

  const result = await getStoreOrdersAction({ storeId, ...filters });

  if (result.hasError || !result.payload) {
    const t = await getTranslations();
    return <ErrorState title={t('orders.list.errorLoading')} />;
  }

  return (
    <OrderListContainer
      orders={result.payload.data}
      total={result.payload.total}
      storeId={storeId}
      subdomain={subdomain}
    />
  );
}
