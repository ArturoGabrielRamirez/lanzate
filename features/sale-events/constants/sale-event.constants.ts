/**
 * Sale Event Constants
 *
 * Display labels and badge variant mappings for sale event
 * discount types and scopes (the status tones are in sale-event-status-tone.constants.ts).
 */

import type { BadgeVariant } from '@/features/global/types/badge.types';
import { SaleEventDiscountType, SaleEventScope, SaleEventStatus } from '@/features/sale-events/types';

/** Spanish display labels for each discount type */
export const DISCOUNT_TYPE_LABELS: Record<SaleEventDiscountType, string> = {
  [SaleEventDiscountType.PERCENTAGE]: 'Porcentaje',
  [SaleEventDiscountType.FIXED_PRICE]: 'Precio fijo',
  [SaleEventDiscountType.COMBO_PRICE]: 'Combo',
};

/** Spanish display labels for each scope */
export const SCOPE_LABELS: Record<SaleEventScope, string> = {
  [SaleEventScope.ALL_STORE]: 'Toda la tienda',
  [SaleEventScope.SPECIFIC_PRODUCTS]: 'Productos específicos',
  [SaleEventScope.BUNDLE]: 'Combo de productos',
};

/** Spanish display labels for each stored status */
export const STATUS_LABELS: Record<SaleEventStatus, string> = {
  [SaleEventStatus.ACTIVE]: 'Activo',
  [SaleEventStatus.PAUSED]: 'Pausado',
  [SaleEventStatus.ARCHIVED]: 'Archivado',
};

/** Badge variants for discount type badges */
export const DISCOUNT_TYPE_BADGE_VARIANTS: Record<SaleEventDiscountType, BadgeVariant> = {
  [SaleEventDiscountType.PERCENTAGE]: 'violet',
  [SaleEventDiscountType.FIXED_PRICE]: 'info',
  [SaleEventDiscountType.COMBO_PRICE]: 'primary',
};

/** Badge variants for scope badges */
export const SCOPE_BADGE_VARIANTS: Record<SaleEventScope, BadgeVariant> = {
  [SaleEventScope.ALL_STORE]: 'success',
  [SaleEventScope.SPECIFIC_PRODUCTS]: 'info',
  [SaleEventScope.BUNDLE]: 'primary',
};

/** Default tagline used when none is provided for flyer generation */
export const FLYER_DEFAULT_TAGLINE = '¡Aprovéchalo antes que se agote!';

/** In-memory rate limit config for flyer generation (requests per window) */
export const FLYER_RATE_LIMIT_MAX = 10;
export const FLYER_RATE_LIMIT_WINDOW_MS = 60 * 1000;

/** Display statuses that allow flyer generation */
export const FLYER_ALLOWED_DISPLAY_STATUSES = new Set(['RUNNING', 'SCHEDULED', 'PAUSED']);

/**
 * Grid template shared by the campaigns table header, rows and skeleton:
 * campaign | discount | scope | status | dates | actions.
 */
export const SALE_EVENT_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1.2fr_1.5fr_1fr_1.3fr_204px]';

/** Number of columns of the campaigns table; its skeleton draws as many. */
export const SALE_EVENT_LIST_COLUMNS = 6;

/** Placeholder rows the campaigns skeleton draws while the list loads. */
export const SALE_EVENT_SKELETON_ROWS = 5;

/** Pagination of the campaigns list (`?page=` and `?pageSize=`). */
export const SALE_EVENT_DEFAULT_PAGE = 1;
export const SALE_EVENT_DEFAULT_PAGE_SIZE = 10;

/**
 * Sort orders of the campaigns list (`?sort=`): newest first (the default), the ones that start
 * first, the ones that end first (campaigns without an end date last) and by name.
 */
export const SALE_EVENT_SORTS = ['createdAt-desc', 'startAt-asc', 'endAt-asc', 'name-asc'] as const;
export const SALE_EVENT_DEFAULT_SORT = 'createdAt-desc';

/** Products with more variants than this get a text filter in the campaign form (point 10). */
export const SALE_EVENT_VARIANT_FILTER_THRESHOLD = 8;

/** The banner warns about active campaigns that end within this many days. */
export const SALE_EVENT_ENDING_SOON_DAYS = 3;
export const SALE_EVENT_ENDING_SOON_WINDOW_MS = SALE_EVENT_ENDING_SOON_DAYS * 24 * 60 * 60 * 1000;
