export const OFFLINE_QUEUE_DB_NAME = 'lanzate_pos'
export const OFFLINE_QUEUE_DB_VERSION = 1
export const OFFLINE_QUEUE_STORE_NAME = 'pending_orders'

/** Web Lock that lets only one POS tab upload the offline queue at a time. */
export const OFFLINE_SYNC_LOCK_NAME = 'lanzate-pos-offline-sync'

/** Window event fired after a sale is queued so the sync runs right away. */
export const OFFLINE_QUEUE_CHANGED_EVENT = 'pos:offline-queue-changed'
