/**
 * Activity Log UI Constants
 *
 * Default values, pagination options and entity routes/colors for the activity log feature.
 * Action labels live in messages (`activityLog.actions.*`).
 */

import { DEFAULT_PAGE_SIZE } from '@/features/global/constants';
import type { BadgeVariant } from '@/features/global/types/badge.types';

/**
 * Default filter and pagination values for the activity log viewer.
 * These match the nuqs param defaults used in ActivityLogContainer.
 */
export const ACTIVITY_LOG_DEFAULTS = {
  SEARCH: '',
  ENTITY_TYPE: '',
  DATE_FROM: '',
  DATE_TO: '',
  PAGE: 1,
  PAGE_SIZE: DEFAULT_PAGE_SIZE,
} as const;

/** Admin screens (not the public storefront) for each entity type that has one. */
export const ENTITY_ROUTES: Record<string, (subdomain: string, entityId: string) => string> = {
  ORDER: (subdomain, entityId) => `/stores/${subdomain}/orders/${entityId}`,
  PRODUCT: (subdomain, entityId) => `/stores/${subdomain}/products/${entityId}`,
  BRANCH: (subdomain, entityId) => `/stores/${subdomain}/operations/branches/${entityId}`,
  EMPLOYEE: (subdomain, entityId) => `/stores/${subdomain}/operations/employees/${entityId}`,
};

/**
 * Color classes applied to the entity-type Badge per entity type.
 * Falls back to neutral when the entity type is not explicitly mapped.
 */
export const ENTITY_BADGE_VARIANT: Record<string, BadgeVariant> = {
  ORDER: 'info',
  PRODUCT: 'success',
  BRANCH: 'primary',
  USER: 'violet',
  EMPLOYEE: 'teal',
};

/**
 * Fixed English sentences written before details became translatable, mapped to their
 * `activityLog.details.<key>` message. Sentences with data glued in are not listed.
 */
export const LEGACY_DETAIL_KEYS: Record<string, string> = {
  'Order created via POS': 'orderCreatedViaPos',
  'Payment voided': 'paymentVoided',
  'Order marked as fully paid': 'orderMarkedPaid',
  'Order marked as fully paid via MercadoPago': 'orderMarkedPaidMercadoPago',
  'Store closed automatically — owner account deletion grace period lapsed.': 'storeClosedAccountDeletion',
};

export const FALLBACK_BADGE_VARIANT: BadgeVariant = 'muted';

export const ACTIVITY_LOG_SKELETON_ROWS = 5;

/** Grid template shared by the activity log table header and rows. */
export const ACTIVITY_LOG_ROW_GRID_CLASSNAME = 'md:grid-cols-[2fr_1.5fr_1fr_1fr_1fr_80px]';
