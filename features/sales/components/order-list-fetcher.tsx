import { getTranslations } from 'next-intl/server';

import { getStoreOrdersAction } from '@/features/sales/actions/get-store-orders.action';
import { OrderListContainer } from '@/features/sales/components/order-list-container';
import type { OrderListFetcherProps } from '@/features/sales/types/order-listing.types';
import { parseOrderQueryParams } from '@/features/sales/utils';


export async function OrderListFetcher({ storeId, subdomain, searchParams }: OrderListFetcherProps) {
  const filters = parseOrderQueryParams(searchParams);

  const result = await getStoreOrdersAction({ storeId, ...filters });

  if (result.hasError || !result.payload) {
    const t = await getTranslations();
    return (
      <div className="container mx-auto py-8">
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <p className="text-destructive">{t('orders.list.errorLoading')}</p>
        </div>
      </div>
    );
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
