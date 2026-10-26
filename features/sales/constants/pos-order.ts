export const MAX_POS_ORDER_CREATE_RETRIES = 3
export const MAX_OFFLINE_SYNC_RETRIES = 5

export const TERMINAL_PAYMENT_STATUSES = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const

/** Offline replays older than this are evaluated with current campaigns (72 h). */
export const OFFLINE_REPLAY_WINDOW_MS = 72 * 60 * 60 * 1000

/** Wait after the last cart change before asking the server for a cart preview. */
export const POS_PREVIEW_DEBOUNCE_MS = 300
