import type { NotificationItem } from '@/features/notifications/types/notification.types';

import type { ProductStatus, StoreAlertType } from '@prisma/client';

/**
 * Store Notifications Types
 *
 * Mixes three sources:
 * - alertItems: individual ProductBatch alerts (near-expiry/expired/pending
 *   credit), computed at read time but dismissal-aware — a dismissed
 *   (userId, batchId, alertType) combo is excluded by getStoreAlertItemsData.
 * - openOrderCount: computed at read time, no dismissal (real pending work,
 *   not an informational alert — shouldn't be hideable).
 * - recentEvents/unreadEventCount: real Notification rows, already scoped
 *   to the viewing user at write time by resolveNotificationRecipientsData
 *   — no extra filtering needed when reading.
 */

export interface StoreAlertItem {
  /** ProductBatch id */
  id: string;
  alertType: StoreAlertType;
  productName: string;
  batchCode: string | null;
  expiryDate: Date;
  quantity: number;
  /** Shown as a tag when the product isn't ACTIVE (it isn't sold, its lots still need attention). */
  productStatus: ProductStatus;
}

export interface StoreNotificationsData {
  /** Individual batch alerts (near-expiry/expired/pending credit), dismissal-aware */
  alertItems: StoreAlertItem[];
  /** Online/remote orders with lifecycleStatus = OPEN and channel != POS */
  openOrderCount: number;
  /** Unread Notification rows scoped to this store for the current viewer */
  unreadEventCount: number;
  /** Latest Notification rows scoped to this store for the current viewer, newest first */
  recentEvents: NotificationItem[];
  /** alertItems.length + openOrderCount + unreadEventCount */
  totalCount: number;
}
