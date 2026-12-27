import { unstable_rethrow } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ErrorState } from '@/features/global/components/error-state/error-state';
import { OrderListContainer } from '@/features/sales/components/order-list-container';
import type { OrderListFetcherProps } from '@/features/sales/types/order-listing.types';
import type { LoadedOrdersPage } from '@/features/sales/types/orders-list.types';
import { loadOrdersPage } from '@/features/sales/utils/load-orders-page';

/**
 * Async RSC that reads the list URL (search, filters, sort, page, page size), loads that page of
 * orders (`loadOrdersPage`: valid page sizes only, a stale page clamped to the last one) and
 * renders OrderListContainer with it and the effective page. Wrapped in <Suspense> by the page.
 */
export async function OrderListFetcher({ storeId, subdomain, searchParams }: OrderListFetcherProps) {
  let loaded: LoadedOrdersPage;
  try {
    loaded = await loadOrdersPage(storeId, searchParams);
  } catch (error) {
    unstable_rethrow(error);
    const t = await getTranslations();
    return <ErrorState title={t('orders.list.errorLoading')} />;
  }

  return (
    <OrderListContainer
      orders={loaded.orders}
      total={loaded.total}
      page={loaded.page}
      pageSize={loaded.pageSize}
      subdomain={subdomain}
      hasFilters={loaded.hasFilters}
    />
  );
}
