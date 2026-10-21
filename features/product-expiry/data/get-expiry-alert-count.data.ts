import { classifyStoreBatchAlertsService } from '@/features/product-expiry/services/classify-store-batch-alerts.service';

/**
 * Real-time count for the "Vencimientos" card on the store overview page —
 * deliberately independent of StoreAlertDismissal: this is meant to always
 * reflect the true number of batches needing attention, regardless of what
 * any individual user dismissed in the store notification bell.
 */
export async function getExpiryAlertCountData(
  storeId: string,
): Promise<{ nearExpiry: number; expired: number }> {
  const { expired, nearExpiry } = await classifyStoreBatchAlertsService(storeId);
  return { nearExpiry: nearExpiry.length, expired: expired.length };
}
