"use server"

import { Prisma } from '@prisma/client';

import type { InsertActivityLogParams } from '@/features/global/types/activity-log.types';
import { prisma } from '@/lib/prisma';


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
      storeId: params.storeId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details,
      metadata: params.metadata ? (params.metadata as Prisma.InputJsonValue) : Prisma.DbNull,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
  });
}
