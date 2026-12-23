import type { BadgeVariant } from '@/features/global/types/badge.types';

export const POS_TOP_PRODUCTS_GRID_SIZE = 4
export const POS_LAST_ORDERS_COUNT = 3
/** "Top productos" reloads after a sale at most this often (a `groupBy` over every line of the store). A store change always reloads. */
export const POS_TOP_PRODUCTS_MIN_RELOAD_MS = 5 * 60 * 1000
/** The checkout's payment methods, settings and sale number are asked again (in the background) when older than this. */
export const POS_CHECKOUT_DATA_MAX_AGE_MS = 10 * 60 * 1000
/** A pointer / focus on «Cobrar» does not launch another silent request if the last one started less than this ago (opening the checkout always can). */
export const POS_CHECKOUT_DATA_INTENT_RETRY_MS = 60 * 1000
/** POS product search: one page of this size, always page 1, always ACTIVE products. */
export const POS_SEARCH_PAGE_SIZE = 20
export const POS_SEARCH_STATUS = 'ACTIVE' as const
/** The service truncates longer queries (never rejects them). */
export const POS_SEARCH_MAX_QUERY_LENGTH = 100
/**
 * Window event fired after the POS finishes a sale (charged online, queued
 * offline, or uploaded from the offline queue): the "últimas ventas" widget
 * and drawer reload (R-11, cash registers stage 12).
 */
export const POS_SALE_COMPLETED_EVENT = 'pos:sale-completed'
/**
 * Keys captured by the Keyboard Lock API when POS enters fullscreen.
 * Prevents browser shortcuts (new tab, print, refresh, etc.) from firing.
 * Chrome/Edge only — feature-detected at call time; degrades silently elsewhere.
 */
export const KEYBOARD_LOCK_KEYS = [
  'Escape',
  'KeyW',
  'KeyT',
  'KeyN',
  'KeyR',
  'KeyD',
  'KeyP',
  'KeyL',
  'F5',
  'F11',
]

export const MODES_WITHOUT_PAYMENT = ['UNPAID'] as const

export const CHECKOUT_SUCCESS_DISMISS_MS = 2000

export const ORDER_LIFECYCLE_BADGE_VARIANTS: Record<string, BadgeVariant> = {
  OPEN: 'info',
  COMPLETED: 'success',
  CANCELLED: 'danger',
  QUOTE: 'muted',
};

export const ORDER_PAYMENT_BADGE_VARIANTS: Record<string, BadgeVariant> = {
  PAID: 'success',
  UNPAID: 'danger',
  PARTIALLY_PAID: 'warning',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'muted',
};
