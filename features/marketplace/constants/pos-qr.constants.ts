export const MP_QR_DEBOUNCE_MS = 700
export const MP_QR_POLL_INTERVAL_MS = 4000
/** How long a POS QR can be paid: MP expires the preference and the screen stops waiting at the same time. */
export const MP_QR_TTL_MS = 10 * 60 * 1000
export const MP_QR_POLL_TIMEOUT_MS = MP_QR_TTL_MS
export const MP_QR_MAX_CONSECUTIVE_ERRORS = 3
/** external_reference of a POS QR: `pos:{storeId}:{nanoid}` — lets the server tell it came from this store's POS. */
export const MP_QR_EXTERNAL_REFERENCE_PREFIX = 'pos'
