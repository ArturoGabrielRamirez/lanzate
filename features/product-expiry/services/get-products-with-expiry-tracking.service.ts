import { paginate } from '@/features/global/utils/paginate';
import { getProductsWithExpiryTrackingData } from '@/features/product-expiry/data/get-products-with-expiry-tracking.data';
import type { ExpiryTrackedQuery, TrackedExpiryProductsPage } from '@/features/product-expiry/types/expiry-list.types';
import type { ExpiryStatus } from '@/features/product-expiry/types/product-expiry.types';
import { filterTrackedProducts, getTrackedProductBranches } from '@/features/product-expiry/utils/filter-tracked-products';
import { summarizeTrackedExpiry } from '@/features/product-expiry/utils/summarize-tracked-expiry';

/**
 * One page of the products of a store that track expiry, with their active batches and the worst
 * status of each.
 *
 * Every tracked product is read (the lot filters narrow the lots of each product, and the summary
 * counts all of them): the branch options and the expired / about-to-expire counts are worked out
 * on the whole list first, so they stay the same when filtering. Then `filterTrackedProducts`
 * filters and sorts and `paginate` cuts the page. A branch no lot has any more counts as no filter.
 */
export async function getProductsWithExpiryTrackingService(
  storeId: string,
  query: ExpiryTrackedQuery,
): Promise<TrackedExpiryProductsPage> {
  const all = await getProductsWithExpiryTrackingData(storeId);

  const branches = getTrackedProductBranches(all);
  const summary = summarizeTrackedExpiry(all);
  const branchId = branches.some((branch) => branch.id === query.branchId) ? query.branchId : '';

  const filtered = filterTrackedProducts(all, {
    search: query.search,
    status: query.status as ExpiryStatus | '',
    branchId,
    sort: query.sort,
  });
  const { items, total, page } = paginate(filtered, query.page, query.pageSize);

  return { products: items, total, page, trackedCount: all.length, branches, summary };
}
