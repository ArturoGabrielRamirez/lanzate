/**
 * BatchListFetcher Component
 *
 * Async RSC that reads nuqs search params, calls getBatchesByStoreAction,
 * and renders BatchTable or BatchListEmptyState depending on results.
 *
 * Wrapped in <Suspense> in the parent page for streaming.
 */

import { getTranslations } from 'next-intl/server';

import { getBatchesByStoreAction } from '@/features/product-expiry/actions/get-batches-by-store.action';
import { BatchTable } from '@/features/product-expiry/components/batch-table';
import { BatchListEmptyState } from '@/features/product-expiry/components/batch-list-empty-state';
import type { BatchListFetcherProps, ProductBatchRow } from '@/features/product-expiry/types';

interface BatchListFetcherFullProps extends BatchListFetcherProps {
  isOwnerOrAdmin: boolean;
}

export async function BatchListFetcher({
  storeId,
  subdomain,
  searchParams,
  isOwnerOrAdmin,
}: BatchListFetcherFullProps) {
  const t = await getTranslations('store.productExpiry');

  const result = await getBatchesByStoreAction(subdomain, searchParams);

  if (result.hasError || !result.payload) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
        <p className="text-sm text-destructive">
          {t('loadError')}
        </p>
      </div>
    );
  }

  // Serialize Prisma Decimal fields before passing to the Client Component boundary.
  const rows = (JSON.parse(JSON.stringify(result.payload)) as { batches: ProductBatchRow[] }).batches;

  const hasFilters = Boolean(
    searchParams?.status || searchParams?.branchId || searchParams?.categoryId,
  );

  if (rows.length === 0) {
    return <BatchListEmptyState hasFilters={hasFilters} />;
  }

  return (
    <BatchTable
      batches={rows}
      storeId={storeId}
      subdomain={subdomain}
      isOwnerOrAdmin={isOwnerOrAdmin}
    />
  );
}
