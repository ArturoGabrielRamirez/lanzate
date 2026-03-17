/**
 * Activity Log Types
 *
 * Type definitions for the activity log data function parameters.
 */

export type InsertActivityLogParams = {
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: string;
};
