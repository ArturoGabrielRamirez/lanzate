import type { User } from '@supabase/supabase-js';

import {
  findActiveEmailChangeRequestData,
  findPendingEmailChangeRequestData,
  updateEmailChangeRequestData,
  updateUserData,
} from '@/features/auth/data';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';

export type EmailChangeStatusResult =
  | { status: 'completed'; newEmail: string }
  | { status: 'expired' }
  | { status: 'not_found' }
  | { status: 'pending' };

/**
 * Check Email Change Status Service
 *
 * Determines the current state of a user's email change request by comparing
 * Supabase auth state against the pending database record.
 *
 * Returns a typed status result — the calling action maps this to response messages.
 */
export async function checkEmailChangeStatusService(
  authUser: User,
  dbUser: { id: string },
): Promise<EmailChangeStatusResult> {
  const activeRequest = await findActiveEmailChangeRequestData(dbUser.id);

  if (!activeRequest) {
    // No active request — check if there is an expired one to mark as cancelled
    const pendingRequest = await findPendingEmailChangeRequestData(dbUser.id);

    if (pendingRequest && pendingRequest.expiresAt < new Date()) {
      await updateEmailChangeRequestData(pendingRequest.id, { cancelledAt: new Date() });
      return { status: 'expired' };
    }

    return { status: 'not_found' };
  }

  // Completion detection: authUser.email matches newEmail and Supabase cleared new_email
  const isCompleted =
    authUser.email === activeRequest.newEmail &&
    !authUser.new_email;

  if (isCompleted) {
    const now = new Date();

    await updateEmailChangeRequestData(activeRequest.id, {
      completed: true,
      completedAt: now,
      oldEmailConfirmed: true,
      oldEmailConfirmedAt: now,
      newEmailConfirmed: true,
      newEmailConfirmedAt: now,
    });

    await updateUserData(dbUser.id, { email: activeRequest.newEmail });

    insertActivityLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.EMAIL_CHANGE_COMPLETED,
      entityType: ENTITY_TYPES.USER,
      entityId: dbUser.id,
    }).catch((e) => console.error('[checkEmailChangeStatusService] Log error:', e));

    return { status: 'completed', newEmail: activeRequest.newEmail };
  }

  return { status: 'pending' };
}
