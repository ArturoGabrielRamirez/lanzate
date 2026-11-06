import { getProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/get-products-without-expiry-tracking.data';
import type { UntrackedProductRow } from '@/features/product-expiry/types';

/** The products of a store that do not track expiry yet, optionally filtered by name. */
export async function getProductsWithoutExpiryTrackingService(
  storeId: string,
  search?: string,
): Promise<UntrackedProductRow[]> {
  return getProductsWithoutExpiryTrackingData(storeId, search);
}
