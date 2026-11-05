"use server"

import { Prisma } from '@prisma/client';

import { entityLabelKey, getEntityLabelsData } from '@/features/global/data/get-entity-labels.data';
import type { InsertActivityLogParams } from '@/features/global/types/activity-log.types';
import { prisma } from '@/lib/prisma';


/**
 * Insert Activity Log Data Function
 *
 * Pure data-layer function that creates a new activity log entry in the database.
 * Does NOT use actionWrapper — this is called from within actions that already have it.
 * Errors propagate to the caller — but only to a caller that `await`s it. A
 * `try { void insertActivityLog(...) } catch` never catches anything: the
 * rejection arrives after the `try` block has already finished, and is left
 * unhandled. To log without waiting, use `fireLog` instead.
 *
 * Besides the given fields it stores, inside `metadata`:
 * - `entityLabel`: the entity's readable name at the time (e.g. "#0023"), so the history
 *   keeps showing it even if the entity is later renamed or deleted.
 * - `detail`: the translatable detail line, when the caller passes `detail`.
 *
 * @param params - The activity log fields (userId, action, entityType, entityId, details?, detail?)
 * @returns The created ActivityLog record
 *
 * @example
 * // Without waiting (the usual case, after the business operation is done):
 * fireLog({ userId, action: ACTIVITY_ACTIONS.USER_SIGNUP, entityType: ENTITY_TYPES.USER, entityId: userId });
 *
 * // Waiting for it, when the caller needs to know it was written:
 * try {
 *   await insertActivityLog({ userId, action: ACTIVITY_ACTIONS.USER_SIGNUP, entityType: ENTITY_TYPES.USER, entityId: userId });
 * } catch (e) {
 *   console.error('[handleSignupAction] Log error:', e);
 * }
 */
export async function insertActivityLog(params: InsertActivityLogParams) {
  let entityLabel: string | undefined;
  try {
    const ref = { entityType: params.entityType, entityId: params.entityId };
    entityLabel = (await getEntityLabelsData([ref])).get(entityLabelKey(ref));
  } catch (e) {
    // The label is a nicety: never let it stop the log entry from being written.
    console.error('[Activity Log] Could not resolve entity label:', e);
  }

  const metadata = {
    ...params.metadata,
    ...(entityLabel ? { entityLabel } : {}),
    ...(params.detail ? { detail: params.detail } : {}),
  };

  return await prisma.activityLog.create({
    data: {
      userId: params.userId,
      storeId: params.storeId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details,
      metadata: Object.keys(metadata).length > 0 ? (metadata as Prisma.InputJsonValue) : Prisma.DbNull,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
  });
}
