import type { ExpirySummary } from '@/features/product-expiry/types/expiry-list.types';
import type { TrackedProductRow } from '@/features/product-expiry/types/product-expiry.types';

/**
 * How many active lots (the tracked list only carries lots with stock) of all the tracked products
 * already expired and how many are about to, for the banners of the expiry page.
 */
export function summarizeTrackedExpiry(products: TrackedProductRow[]): ExpirySummary {
  let expiredCount = 0;
  let nearExpiryCount = 0;
  for (const product of products) {
    for (const batch of product.batches) {
      if (batch.expiryStatus === 'EXPIRED') expiredCount += 1;
      else if (batch.expiryStatus === 'NEAR_EXPIRY') nearExpiryCount += 1;
    }
  }
  return { expiredCount, nearExpiryCount };
}
