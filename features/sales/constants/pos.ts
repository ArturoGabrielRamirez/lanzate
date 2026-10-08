export const POS_TOP_PRODUCTS_GRID_SIZE = 4
export const POS_LAST_ORDERS_COUNT = 3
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

export const MODES_WITHOUT_PAYMENT = ['UNPAID', 'QUOTE'] as const

export const CHECKOUT_SUCCESS_DISMISS_MS = 2000
