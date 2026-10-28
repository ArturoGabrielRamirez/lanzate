/**
 * Activity Log Types
 *
 * Type definitions for the activity log data function parameters.
 */

/**
 * A translatable detail line: `key` points at `activityLog.details.<key>` in the
 * messages and `params` fills its placeholders. Stored in `metadata.detail`.
 */
export type ActivityDetail = {
  key: string;
  params?: Record<string, string | number>;
};

export type InsertActivityLogParams = {
  userId: string;
  storeId?: string;
  action: string;
  entityType: string;
  entityId: string;
  /** Plain-text fallback (also searched by the history filter). */
  details?: string;
  /** Translatable version of `details`; the history prefers it. */
  detail?: ActivityDetail;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};
