import { countProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/count-products-without-expiry-tracking.data';
import { getProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/get-products-without-expiry-tracking.data';
import type { UntrackedExpiryProductsPage } from '@/features/product-expiry/types/expiry-list.types';

/**
 * One page of the products of a store that do not track expiry yet, optionally filtered by name.
 * The total is counted with the same search; a page past the last one returns the last.
 */
export async function getProductsWithoutExpiryTrackingService(
  storeId: string,
  search: string | undefined,
  page: number,
  pageSize: number,
): Promise<UntrackedExpiryProductsPage> {
  const total = await countProductsWithoutExpiryTrackingData(storeId, search);
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const effectivePage = Math.min(Math.max(1, page), lastPage);

  const products =
    total === 0
      ? []
      : await getProductsWithoutExpiryTrackingData(storeId, search, {
          skip: (effectivePage - 1) * pageSize,
          take: pageSize,
        });

  return { products, total, page: effectivePage };
}
