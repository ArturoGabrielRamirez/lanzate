import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import type { InsertActivityLogParams } from '@/features/global/types/activity-log.types';

/**
 * Fire-and-forget activity log helper
 *
 * Calls insertActivityLog as a non-blocking background operation.
 * Async rejections are caught and logged to console so they never
 * interrupt the calling action's response.
 *
 * Replaces the previous try { void insertActivityLog() } catch pattern,
 * which only caught synchronous errors and left async rejections unhandled.
 *
 * @param params - Activity log parameters (userId, action, entityType, entityId, ...)
 *
 * @example
 * fireLog({
 *   userId: dbUser.id,
 *   storeId: store.id,
 *   action: ACTIVITY_ACTIONS.STORE_CREATED,
 *   entityType: ENTITY_TYPES.STORE,
 *   entityId: store.id,
 * });
 */
export function fireLog(params: InsertActivityLogParams): void {
  insertActivityLog(params).catch((e) =>
    console.error('[Activity Log] Failed to insert log:', e)
  );
}
