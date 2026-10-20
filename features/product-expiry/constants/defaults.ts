/**
 * Product Expiry Default Constants
 *
 * Centralized numeric and config defaults for the product-expiry feature.
 * Single source of truth for threshold values used across data, service, and UI layers.
 */

import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ExpiryStatus } from '@/features/product-expiry/types';

/** Days ahead used by the sidebar alert badge to count near-expiry batches. */
export const DEFAULT_ALERT_BADGE_THRESHOLD_DAYS = 30;

/** Days ahead used for per-batch NEAR_EXPIRY status coloring (overridable per product). */
export const DEFAULT_EXPIRY_THRESHOLD_DAYS = 7;

/** Batch list page size for paginated queries. */
export const BATCH_PAGE_SIZE = 25;

/** Default page size for the store-wide batch adjustment reports list — the "last 5" dialog overrides this explicitly. */
export const BATCH_ADJUSTMENT_PAGE_SIZE = 25;

/** All valid adjustment types for schema validation. */
export const VALID_ADJUSTMENT_TYPES = [
  BatchAdjustmentType.PERDIDA_TOTAL,
  BatchAdjustmentType.RECLAMO_PROVEEDOR,
  BatchAdjustmentType.RENOVADO,
  BatchAdjustmentType.CARGA_ERRONEA,
  BatchAdjustmentType.CORRECCION_CANTIDAD,
] as const;

/** Badge variant map for ExpiryStatus display in the batch table. */
export const STATUS_BADGE_VARIANT: Record<ExpiryStatus, 'danger' | 'warning' | 'success'> = {
  EXPIRED: 'danger',
  NEAR_EXPIRY: 'warning',
  OK: 'success',
};

/** Numeric ordering for ExpiryStatus severity — higher = worse. */
export const STATUS_ORDER: Record<ExpiryStatus, number> = {
  EXPIRED: 2,
  NEAR_EXPIRY: 1,
  OK: 0,
};

/** Left border Tailwind classes per ExpiryStatus for the tracked products table row. */
export const STATUS_LEFT_BORDER: Record<ExpiryStatus, string> = {
  EXPIRED: 'border-l-[3px] border-l-destructive',
  NEAR_EXPIRY: 'border-l-[3px] border-l-yellow-500',
  OK: 'border-l-[3px] border-l-transparent',
};

/** Badge background/text Tailwind classes per ExpiryStatus. */
export const STATUS_CLASSES: Record<ExpiryStatus, string> = {
  EXPIRED: 'bg-destructive/10 text-destructive border border-destructive/20',
  NEAR_EXPIRY: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/20',
  OK: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
};;
