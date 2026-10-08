/**
 * Offline Queue Types
 *
 * Type definitions for offline-first POS order queue.
 * Orders created offline are stored in IndexedDB and synced when connection restored.
 *
 * Architecture:
 * - IndexedDB stores PendingOrder objects
 * - Background sync worker processes queue
 * - Retry logic with exponential backoff
 * - Conflict resolution for failed syncs
 */

import type { PosOrderInput } from '@/features/sales/types/order-creation.types';

/**
 * Sync Status
 *
 * Lifecycle states for queued orders:
 * - pending: Waiting to sync (offline or not yet attempted)
 * - syncing: Currently being sent to server
 * - failed: Sync failed, will retry automatically
 * - requires_review: Permanent failure requiring manual intervention
 */
export type SyncStatus = 'pending' | 'syncing' | 'failed' | 'requires_review';

/**
 * Queued Order Metadata
 *
 * Tracking data for offline order sync status.
 * Stored alongside order data in IndexedDB.
 */
export interface QueuedOrderMetadata {
  /**
   * Timestamp when order was created locally
   * ISO 8601 string
   */
  timestamp: string;

  /**
   * Number of sync attempts made
   * Used for exponential backoff calculation
   */
  retryCount: number;

  /**
   * Current sync status
   */
  status: SyncStatus;

  /**
   * Last error message if sync failed
   * Null if no error or status is 'pending'
   */
  error: string | null;

  /**
   * Timestamp of last sync attempt
   * Null if never attempted
   */
  lastAttemptAt: string | null;

  /**
   * Timestamp when order can be retried
   * Calculated using exponential backoff
   * Null if status is 'pending' or 'requires_review'
   */
  nextRetryAt: string | null;
}

/**
 * Pending Order
 *
 * Complete structure for an offline order in IndexedDB.
 * Combines order data with sync metadata.
 */
export interface PendingOrder {
  /**
   * Unique client-side ID for this pending order
   * Generated using crypto.randomUUID() or nanoid()
   * Used as IndexedDB primary key
   */
  id: string;

  /**
   * Order data to be submitted
   * Same structure as online order creation
   */
  orderData: PosOrderInput;

  /**
   * Sync tracking metadata
   */
  metadata: QueuedOrderMetadata;

  /**
   * User ID who created this order
   * For multi-user POS scenarios
   */
  userId: string;

  /**
   * Local receipt data (optional)
   * Cached for offline display before sync
   */
  localReceipt?: {
    saleNumber: number; // Optimistically generated
    total: number;
    itemCount: number;
    createdAt: string;
  };
}

/**
 * Sync Result
 *
 * Result of a single order sync attempt.
 * Used by sync worker to update metadata.
 */
export interface SyncResult {
  /**
   * Whether sync was successful
   */
  success: boolean;

  /**
   * Server order ID if synced successfully
   * Null if failed
   */
  orderId: string | null;

  /**
   * Server sale number if synced successfully
   * Null if failed
   */
  saleNumber: number | null;

  /**
   * Error message if failed
   * Null if successful
   */
  error: string | null;

  /**
   * Whether error is retryable
   * false = move to 'requires_review'
   * true = increment retryCount and schedule next attempt
   */
  retryable: boolean;
}

/**
 * Queue Stats
 *
 * Summary statistics for offline queue.
 * Displayed in POS connection status UI.
 */
export interface QueueStats {
  /**
   * Total orders in queue
   */
  total: number;

  /**
   * Orders waiting to sync
   */
  pending: number;

  /**
   * Orders currently syncing
   */
  syncing: number;

  /**
   * Orders that failed and will retry
   */
  failed: number;

  /**
   * Orders requiring manual review
   */
  requiresReview: number;

  /**
   * Oldest pending order timestamp
   * ISO 8601 string
   */
  oldestPendingAt: string | null;
}
