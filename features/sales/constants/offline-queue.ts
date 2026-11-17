export const OFFLINE_QUEUE_DB_NAME = 'lanzate_pos'
export const OFFLINE_QUEUE_DB_VERSION = 1
export const OFFLINE_QUEUE_STORE_NAME = 'pending_orders'

/** Web Lock that lets only one POS tab upload the offline queue at a time. */
export const OFFLINE_SYNC_LOCK_NAME = 'lanzate-pos-offline-sync'

/** Window event fired after a sale is queued so the sync runs right away. */
export const OFFLINE_QUEUE_CHANGED_EVENT = 'pos:offline-queue-changed'

/**
 * Cash registers stage 19: window event fired after a queued shift operation
 * reached the server (or was removed from the device in review). Detail:
 * `CashShiftOperationSyncedDetail`. The POS shift provider listens to keep
 * its device-local shift in step (spec §4.16).
 */
export const POS_CASH_SHIFT_OPERATION_SYNCED_EVENT = 'pos:cash-shift-operation-synced'

/**
 * Cash registers stage 19 (review 2, finding 4, Horacio's option (b)): the
 * `metadata.error` of a queued close that found its shift already closed by
 * someone else (`closedElsewhere`). It stays on the device in review, so the
 * cashier's count and withdrawal are not lost on a reload, until the cashier
 * removes it. Not a message key: the queue panel builds the text from the
 * close itself.
 */
export const CASH_SHIFT_CLOSE_SUPERSEDED_ERROR = 'cash-shift-close-superseded'
