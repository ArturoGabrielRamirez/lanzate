export const TERMINAL_PAYMENT_STATUSES = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const

/** The currency every POS payment is recorded in; a MercadoPago payment in another one is rejected (A4). */
export const POS_PAYMENT_CURRENCY = 'ARS'

/** Offline replays older than this are evaluated with current campaigns and dated now (72 h). */
export const OFFLINE_REPLAY_WINDOW_MS = 72 * 60 * 60 * 1000

/** How far ahead of the server a device clock may be before its offline marker is distrusted (M7). */
export const OFFLINE_CLOCK_TOLERANCE_MS = 5 * 60 * 1000

/** Wait after the last cart change before asking the server for a cart preview. */
export const POS_PREVIEW_DEBOUNCE_MS = 300

/** A queued sale left in "syncing" longer than this (tab closed mid-send) is retried. */
export const OFFLINE_SYNCING_STALE_MS = 2 * 60 * 1000

/** Max backoff between sync retries of a queued sale. */
export const OFFLINE_SYNC_MAX_BACKOFF_MS = 60 * 1000
