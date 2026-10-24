/**
 * Update Expiry Alert Days Service
 *
 * Saves a product's alert-days override. A number is truncated and kept inside
 * EXPIRY_ALERT_DAYS_MIN..MAX so the limit holds no matter which client calls the
 * action; null clears the override and falls back to the default threshold.
 */

import { EXPIRY_ALERT_DAYS_MAX, EXPIRY_ALERT_DAYS_MIN } from '@/features/product-expiry/constants';
import { updateProductExpiryAlertDaysData } from '@/features/product-expiry/data/update-product-expiry-alert-days.data';
import type { UpdateExpiryAlertDaysServiceInput } from '@/features/product-expiry/types';

export async function updateExpiryAlertDaysService(
  input: UpdateExpiryAlertDaysServiceInput,
): Promise<void> {
  const days =
    input.days === null
      ? null
      : Math.min(EXPIRY_ALERT_DAYS_MAX, Math.max(EXPIRY_ALERT_DAYS_MIN, Math.trunc(input.days)));

  await updateProductExpiryAlertDaysData({ productId: input.productId, storeId: input.storeId, days });
}
