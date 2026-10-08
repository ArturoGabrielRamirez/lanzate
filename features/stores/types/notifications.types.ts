/**
 * Store Notifications Types
 *
 * Aggregated notification counts for the store admin notification center.
 * All counts are computed at read time — no Notification model in the DB.
 */

export interface StoreNotificationsData {
  /** Batches expiring within the configured threshold window (not yet expired, quantity > 0) */
  nearExpiryCount: number;
  /** Batches already past their expiry date with remaining stock (quantity > 0) */
  expiredCount: number;
  /** Batches in PENDING_CREDIT hold status awaiting supplier credit approval */
  pendingCreditCount: number;
  /** Online/remote orders with lifecycleStatus = OPEN and channel != POS */
  openOrderCount: number;
  /** Sum of all four counts */
  totalCount: number;
}
