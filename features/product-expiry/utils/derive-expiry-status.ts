/**
 * Derive Expiry Status
 *
 * Pure function that computes the expiry status of a product batch
 * based on its expiry date and the effective alert threshold.
 *
 * Status is never stored — it is derived at read time.
 * Evaluation order matters and must match the spec:
 * 1. EXPIRED:     expiryDate < today (midnight)
 * 2. NEAR_EXPIRY: today <= expiryDate <= today + effectiveThresholdDays
 * 3. OK:          expiryDate > today + effectiveThresholdDays
 */

import { STATUS_ORDER } from '@/features/product-expiry/constants/defaults';
import type { ExpiryStatus } from '@/features/product-expiry/types/product-expiry.types';

/** Returns the more severe of two ExpiryStatus values. */
export function worstOf(a: ExpiryStatus, b: ExpiryStatus): ExpiryStatus {
  return STATUS_ORDER[a] >= STATUS_ORDER[b] ? a : b;
}

/**
 * Classifies a batch's expiry status against today + threshold window.
 *
 * @param expiryDate - The batch expiry date (UTC)
 * @param effectiveThresholdDays - The number of days before expiry to flag as NEAR_EXPIRY
 *   (resolved from product.expiryAlertDaysOverride ?? storeAlertSettings.expiryAlertDaysThreshold)
 * @returns 'EXPIRED' | 'NEAR_EXPIRY' | 'OK'
 */
export function deriveExpiryStatus(
  expiryDate: Date,
  effectiveThresholdDays: number,
): ExpiryStatus {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(expiryDate);
  expiry.setHours(0, 0, 0, 0);

  if (expiry < today) {
    return 'EXPIRED';
  }

  const thresholdDate = new Date(today);
  thresholdDate.setDate(thresholdDate.getDate() + effectiveThresholdDays);

  if (expiry <= thresholdDate) {
    return 'NEAR_EXPIRY';
  }

  return 'OK';
}
