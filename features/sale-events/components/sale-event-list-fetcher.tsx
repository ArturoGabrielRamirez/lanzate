/**
 * SaleEventListFetcher Component
 *
 * Async RSC that reads the list URL (search, status, sort, page, page size),
 * fetches that page of campaigns and renders SaleEventListContainer with it.
 *
 * Wrapped in <Suspense> in the parent page for streaming.
 */

import { getTranslations } from 'next-intl/server';

import { ErrorState } from '@/features/global/components/error-state/error-state';
import { SaleEventListContainer } from '@/features/sale-events/components/sale-event-list-container';
import { getSaleEventsData } from '@/features/sale-events/data';
import type { SaleEventListFetcherProps, SaleEventWithProducts } from '@/features/sale-events/types';
import { parseSaleEventListParams } from '@/features/sale-events/utils';

export async function SaleEventListFetcher({
  storeId,
  subdomain,
  searchParams,
}: SaleEventListFetcherProps) {
  const t = await getTranslations('store.saleEvents');
  const { search, status, sort, page, pageSize } = parseSaleEventListParams(searchParams);

  let events: SaleEventWithProducts[] = [];
  let expiredEventIds = new Set<string>();
  let total = 0;
  let hasError = false;

  try {
    const raw = await getSaleEventsData(storeId, { search, status, sort, page, pageSize });
    events = raw.events.map((e) => ({ ...e, value: e.value.toNumber() })) as unknown as SaleEventWithProducts[];
    expiredEventIds = raw.expiredEventIds;
    total = raw.total;
  } catch {
    hasError = true;
  }

  if (hasError) {
    return <ErrorState title={t('loadError')} />;
  }

  const hasFilters = Boolean(search || status);

  return (
    <SaleEventListContainer
      events={events}
      total={total}
      storeId={storeId}
      subdomain={subdomain}
      hasFilters={hasFilters}
      expiredEventIds={expiredEventIds}
    />
  );
}
