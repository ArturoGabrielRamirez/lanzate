import { countProductsWithoutExpiryTrackingData } from '@/features/product-expiry/data/count-products-without-expiry-tracking.data';

/** How many products of a store do not track expiry yet. */
export async function countProductsWithoutExpiryTrackingService(storeId: string): Promise<number> {
  return countProductsWithoutExpiryTrackingData(storeId);
}
