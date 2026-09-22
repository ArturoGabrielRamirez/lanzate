/**
 * SaleEventListFetcher Component
 *
 * Async RSC that reads nuqs search params, calls getSaleEventsAction,
 * and renders SaleEventListContainer with the result.
 *
 * Wrapped in <Suspense> in the parent page for streaming.
 */

import { getTranslations } from 'next-intl/server';

import { SaleEventListContainer } from '@/features/sale-events/components/sale-event-list-container';
import { getSaleEventsData } from '@/features/sale-events/data';
import type { SaleEventListFetcherProps, SaleEventWithProducts } from '@/features/sale-events/types';
import { SaleEventStatus } from '@/features/sale-events/types';

export async function SaleEventListFetcher({
  storeId,
  subdomain,
  searchParams,
}: SaleEventListFetcherProps) {
  const t = await getTranslations('store.saleEvents');
  const search = (searchParams?.search as string) || undefined;
  const statusParam = (searchParams?.status as string) || undefined;
  const status = statusParam && Object.values(SaleEventStatus).includes(statusParam as SaleEventStatus)
    ? (statusParam as SaleEventStatus)
    : undefined;

  let events: SaleEventWithProducts[] = [];
  let expiredEventIds = new Set<string>();
  let hasError = false;

  try {
    const raw = await getSaleEventsData(storeId, { search, status });
    events = raw.events.map((e) => ({ ...e, value: e.value.toNumber() })) as unknown as SaleEventWithProducts[];
    expiredEventIds = raw.expiredEventIds;
  } catch {
    hasError = true;
  }

  if (hasError) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
        <p className="text-sm text-destructive">
          {t('loadError')}
        </p>
      </div>
    );
  }

  const hasFilters = Boolean(search || statusParam);

  return (
    <SaleEventListContainer
      events={events}
      storeId={storeId}
      subdomain={subdomain}
      hasFilters={hasFilters}
      expiredEventIds={expiredEventIds}
    />
  );
}
