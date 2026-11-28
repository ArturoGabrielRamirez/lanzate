/**
 * Product Expiry Default Constants
 *
 * Centralized numeric and config defaults for the product-expiry feature.
 * Single source of truth for threshold values used across data, service, and UI layers.
 */

import { BatchAdjustmentType } from '@/features/product-expiry/types';
import type { ExpiryStatus } from '@/features/product-expiry/types';

/** Days ahead used for per-batch NEAR_EXPIRY status coloring (overridable per product). */
export const DEFAULT_EXPIRY_THRESHOLD_DAYS = 7;

/** Allowed range (in days) for a product's alert override. */
export const EXPIRY_ALERT_DAYS_MIN = 1;
export const EXPIRY_ALERT_DAYS_MAX = 365;

/** Batch list page size for paginated queries. */
export const BATCH_PAGE_SIZE = 25;

/** Default page size for the store-wide batch adjustment reports list — the "last 5" dialog overrides this explicitly. */
export const BATCH_ADJUSTMENT_PAGE_SIZE = 10;

/** All valid adjustment types for schema validation. */
export const VALID_ADJUSTMENT_TYPES = [
  BatchAdjustmentType.PERDIDA_TOTAL,
  BatchAdjustmentType.RECLAMO_PROVEEDOR,
  BatchAdjustmentType.RENOVADO,
  BatchAdjustmentType.CARGA_ERRONEA,
  BatchAdjustmentType.CORRECCION_CANTIDAD,
] as const;

/** Value of the "all" option of the filters of the reports page (it is not sent to the server: it means no filter). */
export const EXPIRY_REPORTS_FILTER_ALL = 'ALL';

/** Sort orders of the reports page (`?sort=`): newest first (the default), oldest first, biggest loss first. */
export const EXPIRY_REPORTS_SORTS = ['createdAt-desc', 'createdAt-asc', 'costAmount-desc'] as const;
export const EXPIRY_REPORTS_DEFAULT_SORT = 'createdAt-desc';

/** How many of the latest reports the "Reportes" dialog of the expiry page lists. */
export const RECENT_REPORTS_COUNT = 5;

/** Message key (under `store.productExpiry.report`) of the sentence that says what approving each type of report does. */
export const REPORT_TYPE_DESCRIPTION_KEYS: Record<BatchAdjustmentType, string> = {
  [BatchAdjustmentType.PERDIDA_TOTAL]: 'report.typePerdidaTotalDescription',
  [BatchAdjustmentType.RECLAMO_PROVEEDOR]: 'report.typeReclamoProveedorDescription',
  [BatchAdjustmentType.RENOVADO]: 'report.typeRenovadoDescription',
  [BatchAdjustmentType.CARGA_ERRONEA]: 'report.typeCargaErroneaDescription',
  [BatchAdjustmentType.CORRECCION_CANTIDAD]: 'report.typeCorreccionCantidadDescription',
};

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

/** The two lists of the batches page, switched with the ToggleGroup of its filter row (`?view=`). */
export const EXPIRY_LIST_VIEWS = {
  TRACKED: 'tracked',
  UNTRACKED: 'untracked',
} as const;

/** Search param shared by both lists: the tracked one filters on the client, the untracked one on the server. */
export const EXPIRY_LIST_SEARCH_PARAM = 'q';

/** Sort orders of the tracked list (`?sort=`): by name (the server's order, the default), name descending, nearest expiry first. */
export const EXPIRY_TRACKED_SORTS = ['name-asc', 'name-desc', 'expiry-asc'] as const;
export const EXPIRY_TRACKED_DEFAULT_SORT = 'name-asc';

/** Lot statuses the tracked list can be filtered by (`?status=`). */
export const EXPIRY_TRACKED_STATUSES = ['EXPIRED', 'NEAR_EXPIRY', 'OK'] as const;
