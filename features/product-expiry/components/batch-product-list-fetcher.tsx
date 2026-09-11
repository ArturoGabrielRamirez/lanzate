/**
 * BatchProductListFetcher
 *
 * Async RSC — fetches all batches for a specific product and renders
 * BatchTable or BatchListEmptyState. Wrapped in Suspense by the parent.
 */

import { getBatchesByProductAction } from '@/features/product-expiry/actions/get-batches-by-product.action';
import { BatchTable } from '@/features/product-expiry/components/batch-table';
import { BatchListEmptyState } from '@/features/product-expiry/components/batch-list-empty-state';
import type { ProductBatchRow } from '@/features/product-expiry/types';

interface BatchProductListFetcherProps {
  productId: string;
  variantId?: string;
  subdomain: string;
  storeId: string;
  isOwnerOrAdmin?: boolean;
}

export async function BatchProductListFetcher({
  productId,
  variantId,
  subdomain,
  storeId,
  isOwnerOrAdmin = true,
}: BatchProductListFetcherProps) {
  const result = await getBatchesByProductAction(subdomain, productId, variantId);

  if (result.hasError || !result.payload) {
    return <BatchListEmptyState hasFilters={false} />;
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
