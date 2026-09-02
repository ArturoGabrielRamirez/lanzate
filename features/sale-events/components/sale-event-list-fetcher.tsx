/**
 * SaleEventListFetcher Component
 *
 * Async RSC that reads nuqs search params, calls getSaleEventsAction,
 * and renders SaleEventListContainer with the result.
 *
 * Wrapped in <Suspense> in the parent page for streaming.
 */

import { getSaleEventsData } from '@/features/sale-events/data';
import { SaleEventListContainer } from '@/features/sale-events/components/sale-event-list-container';
import type { SaleEventListFetcherProps } from '@/features/sale-events/types';
import { SaleEventStatus } from '@/features/sale-events/types';

export async function SaleEventListFetcher({
  storeId,
  subdomain,
  searchParams,
}: SaleEventListFetcherProps) {
  const search = (searchParams?.search as string) || undefined;
  const statusParam = (searchParams?.status as string) || undefined;
  const status = statusParam && Object.values(SaleEventStatus).includes(statusParam as SaleEventStatus)
    ? (statusParam as SaleEventStatus)
    : undefined;

  let events: Awaited<ReturnType<typeof getSaleEventsData>> = [];
  let hasError = false;

  try {
    events = await getSaleEventsData(storeId, { search, status });
  } catch {
    hasError = true;
  }

  if (hasError) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
        <p className="text-sm text-destructive">
          Error al cargar las campañas. Intentá de nuevo.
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
    />
  );
}
