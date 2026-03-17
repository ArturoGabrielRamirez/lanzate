import { prisma } from '@/lib/prisma';

import type { InsertActivityLogParams } from '@/features/global/types/activity-log.types';

/**
 * Insert Activity Log Data Function
 *
 * Pure data-layer function that creates a new activity log entry in the database.
 * Does NOT use actionWrapper — this is called from within actions that already have it.
 * Errors propagate to the caller's try/catch.
 *
 * @param params - The activity log fields (userId, action, entityType, entityId, details?)
 * @returns The created ActivityLog record
 *
 * @example
 * try {
 *   void insertActivityLog({ userId, action: ACTIVITY_ACTIONS.USER_SIGNUP, entityType: ENTITY_TYPES.USER, entityId: userId });
 * } catch (e) {
 *   console.error('[handleSignupAction] Log error:', e);
 * }
 */
export async function insertActivityLog(params: InsertActivityLogParams) {
  return await prisma.activityLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details,
    },
  });
}
