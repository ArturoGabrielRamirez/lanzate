'use server';

import { revalidatePath } from 'next/cache';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import {
  findActiveEmailChangeRequestData,
  updateEmailChangeRequestData,
  updateUserData,
} from '@/features/auth/data';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { prisma } from '@/lib/prisma';

/**
 * Check Email Change Status Server Action
 *
 * Checks whether the dual-confirmation email change flow has been completed.
 * Completion is detected by comparing the Supabase auth user's current email
 * against the pending request's newEmail (when new_email is null, both sides confirmed).
 *
 * Flow:
 * 1. Call requireAuth() to get fresh authUser and dbUser
 * 2. Find the active (non-completed, non-cancelled, non-expired) EmailChangeRequest
 * 3. If no active request: return early with EMAIL_CHANGE_NOT_FOUND message
 * 4. Check for expiration (find raw pending request without expiresAt filter)
 *    - If expired: mark as cancelled, return expired status
 * 5. Completion detection: authUser.email === newEmail AND new_email is null
 *    - Mark completed, sync dbUser.email, fire-and-forget log, revalidate
 * 6. If not complete: return pending status
 *
 * @returns ServerResponse with completion or pending status
 *
 * @example
 * ```tsx
 * const result = await handleCheckEmailChangeStatusAction();
 * if (!result.hasError) {
 *   // Status checked — refresh page to reflect new state
 * }
 * ```
 */
export async function handleCheckEmailChangeStatusAction() {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    // Find active (non-expired) request first
    const activeRequest = await findActiveEmailChangeRequestData(dbUser.id);

    if (!activeRequest) {
      // Check if there is a raw pending request that may be expired
      const rawPending = await prisma.emailChangeRequest.findFirst({
        where: {
          userId: dbUser.id,
          completed: false,
          cancelledAt: null,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (rawPending && rawPending.expiresAt < new Date()) {
        // Mark as cancelled due to expiration
        await updateEmailChangeRequestData(rawPending.id, { cancelledAt: new Date() });
        revalidatePath('/profile/security/email');
        return formatSuccess(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_EXPIRED, null);
      }

      // No pending request at all
      return formatSuccess(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_NOT_FOUND, null);
    }

    // Completion detection: authUser.email matches newEmail and new_email is gone.
    // authUser.new_email is a top-level field on the Supabase User object —
    // it is set when a change is pending and cleared when both sides confirm.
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

      // Sync the database user's email to match the confirmed new email
      await updateUserData(dbUser.id, { email: activeRequest.newEmail });

      // Fire-and-forget: log email change completed activity — never block response
      try {
        void insertActivityLog({
          userId: dbUser.id,
          action: ACTIVITY_ACTIONS.EMAIL_CHANGE_COMPLETED,
          entityType: ENTITY_TYPES.USER,
          entityId: dbUser.id,
        });
      } catch (e) {
        console.error('[handleCheckEmailChangeStatusAction] Log error:', e);
      }

      revalidatePath('/profile/security/email');

      return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED, null);
    }

    // Still pending — neither side has confirmed yet (or only partial, which we don't surface)
    revalidatePath('/profile/security/email');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_REQUEST, null);
  });
}
