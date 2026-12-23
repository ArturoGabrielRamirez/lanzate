/**
 * SaleEventListFetcher Component
 *
 * Async RSC that reads the list URL (search, status, sort, page, page size), loads that page of
 * campaigns (`loadSaleEventsPage`: valid page sizes only, a stale page clamped to the last one)
 * and renders SaleEventListContainer with it and the effective page.
 *
 * Wrapped in <Suspense> in the parent page for streaming.
 */

import { unstable_rethrow } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { ErrorState } from '@/features/global/components/error-state/error-state';
import { SaleEventListContainer } from '@/features/sale-events/components/sale-event-list-container';
import type { SaleEventListFetcherProps } from '@/features/sale-events/types';
import type { LoadedSaleEventsPage } from '@/features/sale-events/types/sale-events-list.types';
import { loadSaleEventsPage } from '@/features/sale-events/utils/load-sale-events-page';

export async function SaleEventListFetcher({
  storeId,
  subdomain,
  searchParams,
}: SaleEventListFetcherProps) {
  const t = await getTranslations('store.saleEvents');

  let loaded: LoadedSaleEventsPage;
  try {
    loaded = await loadSaleEventsPage(storeId, searchParams ?? {});
  } catch (error) {
    unstable_rethrow(error);
    return <ErrorState title={t('loadError')} />;
  }

  return (
    <SaleEventListContainer
      events={loaded.events}
      total={loaded.total}
      page={loaded.page}
      pageSize={loaded.pageSize}
      storeId={storeId}
      subdomain={subdomain}
      hasFilters={Boolean(loaded.search || loaded.status)}
      expiredEventIds={loaded.expiredEventIds}
    />
  );
}
