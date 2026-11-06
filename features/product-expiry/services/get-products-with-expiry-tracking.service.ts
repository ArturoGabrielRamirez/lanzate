import { getProductsWithExpiryTrackingData } from '@/features/product-expiry/data/get-products-with-expiry-tracking.data';
import type { TrackedProductRow } from '@/features/product-expiry/types';

/** The products of a store that track expiry, with their active batches and the worst status of each. */
export async function getProductsWithExpiryTrackingService(storeId: string): Promise<TrackedProductRow[]> {
  return getProductsWithExpiryTrackingData(storeId);
}
