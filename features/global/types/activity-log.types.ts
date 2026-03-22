/**
 * Activity Log Types
 *
 * Type definitions for the activity log data function parameters.
 */

export type InsertActivityLogParams = {
  userId: string;
  storeId?: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};
