/**
 * Withdrawal request constants (Disposición 954/2025, right of withdrawal).
 */

/** Days a buyer has to withdraw, counted from the order. Longer only flags the request, never rejects it. */
export const WITHDRAWAL_WINDOW_DAYS = 10

/**
 * How far back the buyer's online order is looked up by email. Longer than the 10 days of the right
 * itself: those count from the delivery, which can be days after the order.
 */
export const WITHDRAWAL_ORDER_SEARCH_DAYS = 30

export const WITHDRAWAL_CODE_PREFIX = 'ARR-'
export const WITHDRAWAL_CODE_LENGTH = 8
/** No 0/O, 1/I/L: the buyer may have to read the code aloud or copy it by hand. */
export const WITHDRAWAL_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
/** Tries before giving up when a generated code already exists. */
export const WITHDRAWAL_CODE_MAX_ATTEMPTS = 5

/** Soft limits against fake requests, per store. The IP only exists as an HMAC. */
export const MAX_WITHDRAWAL_REQUESTS_PER_IP_PER_HOUR = 5
export const MAX_WITHDRAWAL_REQUESTS_PER_EMAIL_PER_DAY = 3

export const MAX_WITHDRAWAL_COMMENT_LENGTH = 1000
export const MAX_WITHDRAWAL_NAME_LENGTH = 120
export const MAX_WITHDRAWAL_ORDER_REFERENCE_LENGTH = 60

export const HOUR_IN_MS = 60 * 60 * 1000
export const DAY_IN_MS = 24 * HOUR_IN_MS
