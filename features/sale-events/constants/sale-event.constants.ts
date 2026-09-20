/**
 * Sale Event Constants
 *
 * Display labels and badge variant mappings for sale event
 * discount types, scopes, and display statuses.
 */

import type { SaleEventDisplayStatus } from '@/features/sale-events/types';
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

/** Spanish display labels for each derived display status */
export const DISPLAY_STATUS_LABELS: Record<SaleEventDisplayStatus, string> = {
  SCHEDULED: 'Programado',
  RUNNING: 'En curso',
  EXPIRED: 'Vencido',
  PAUSED: 'Pausado',
  ARCHIVED: 'Archivado',
};

/** Badge color variant for each derived display status */
export const DISPLAY_STATUS_BADGE_VARIANT: Record<SaleEventDisplayStatus, string> = {
  RUNNING: 'green',
  SCHEDULED: 'blue',
  EXPIRED: 'gray',
  PAUSED: 'yellow',
  ARCHIVED: 'gray',
};

/** CSS class names for discount type badges */
export const DISCOUNT_TYPE_BADGE_CLASSES: Record<SaleEventDiscountType, string> = {
  [SaleEventDiscountType.PERCENTAGE]: 'bg-violet-100 text-violet-700 border-violet-200',
  [SaleEventDiscountType.FIXED_PRICE]: 'bg-blue-100 text-blue-700 border-blue-200',
  [SaleEventDiscountType.COMBO_PRICE]: 'bg-orange-100 text-orange-700 border-orange-200',
};

/** CSS class names for scope badges */
export const SCOPE_BADGE_CLASSES: Record<SaleEventScope, string> = {
  [SaleEventScope.ALL_STORE]: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  [SaleEventScope.SPECIFIC_PRODUCTS]: 'bg-blue-100 text-blue-700 border-blue-200',
  [SaleEventScope.BUNDLE]: 'bg-orange-100 text-orange-700 border-orange-200',
};

/** CSS class names for display status chips */
export const DISPLAY_STATUS_BADGE_CLASSES: Record<SaleEventDisplayStatus, string> = {
  RUNNING: 'bg-green-100 text-green-700 border-green-200',
  SCHEDULED: 'bg-blue-100 text-blue-700 border-blue-200',
  EXPIRED: 'bg-gray-100 text-gray-600 border-gray-200',
  PAUSED: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  ARCHIVED: 'bg-gray-100 text-gray-500 border-gray-200',
};

/** Default tagline used when none is provided for flyer generation */
export const FLYER_DEFAULT_TAGLINE = '¡Aprovéchalo antes que se agote!';

/** In-memory rate limit config for flyer generation (requests per window) */
export const FLYER_RATE_LIMIT_MAX = 10;
export const FLYER_RATE_LIMIT_WINDOW_MS = 60 * 1000;

/** Display statuses that allow flyer generation */
export const FLYER_ALLOWED_DISPLAY_STATUSES = new Set(['RUNNING', 'SCHEDULED', 'PAUSED']);
