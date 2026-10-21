import type { NotificationItem } from '@/features/notifications/types/notification.types';

/**
 * Store Notifications Types
 *
 * Mixes two sources: the 4 gauge counts below are computed at read time
 * (no persistence, no per-recipient scoping — permission-filtered by the
 * caller). recentEvents/unreadEventCount are real Notification rows,
 * already scoped to the viewing user at write time by
 * resolveNotificationRecipientsData — no extra filtering needed when reading.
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
  /** Unread Notification rows scoped to this store for the current viewer */
  unreadEventCount: number;
  /** Latest Notification rows scoped to this store for the current viewer, newest first */
  recentEvents: NotificationItem[];
  /** Sum of the 4 gauge counts + unreadEventCount */
  totalCount: number;
}
