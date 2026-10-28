/**
 * BatchProductListFetcher
 *
 * Async RSC — fetches all batches for a specific product and renders
 * BatchTable or BatchListEmptyState. Wrapped in Suspense by the parent.
 */

import { ErrorState } from '@/features/global/components/error-state/error-state';
import { getBatchesByProductAction } from '@/features/product-expiry/actions/get-batches-by-product.action';
import { BatchListEmptyState } from '@/features/product-expiry/components/batch-list-empty-state';
import { BatchTable } from '@/features/product-expiry/components/batch-table';
import type { BatchProductListFetcherProps, ProductBatchRow } from '@/features/product-expiry/types';

export async function BatchProductListFetcher({
  productId,
  variantId,
  subdomain,
  storeId,
  isOwnerOrAdmin = false,
}: BatchProductListFetcherProps) {
  const result = await getBatchesByProductAction(subdomain, productId, variantId);

  if (result.hasError || !result.payload) {
    return <ErrorState />;
  }

  // Serialize Prisma Decimal fields (branch.deliveryFlatRate, variant.price/cost, etc.)
  // before passing to the Client Component boundary.
  const batches = JSON.parse(JSON.stringify(result.payload)) as ProductBatchRow[];

  if (batches.length === 0) {
    return <BatchListEmptyState hasFilters={false} />;
  }

  return (
    <BatchTable
      batches={batches}
      storeId={storeId}
      subdomain={subdomain}
      isOwnerOrAdmin={isOwnerOrAdmin}
    />
  );
}
