'use server';

import { revalidatePath } from 'next/cache';

import { AUTH_SUCCESS_MESSAGES } from '@/features/auth/constants';
import {
  findActiveEmailChangeRequestData,
  markNewEmailConfirmed,
  markOldEmailConfirmed,
  updateUserData,
} from '@/features/auth/data';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Email Confirmation Handler Server Action
 *
 * Called from the EmailConfirmedHandler client component after setSession + getUser.
 * Determines which step of the dual-confirmation flow was just completed and
 * updates the EmailChangeRequest record accordingly.
 *
 * Flow:
 * 1. Call requireAuth() to get authUser + dbUser (session was set by client)
 * 2. Find the active EmailChangeRequest for dbUser
 * 3. If no request found: return success (already completed or cancelled)
 * 4. If isComplete (authUser.new_email is null — both sides confirmed):
 *    a. Mark newEmailConfirmed + completed on the request
 *    b. Update dbUser.email in the database to match the new Supabase email
 *    c. Fire-and-forget: log EMAIL_CHANGE_COMPLETED activity
 *    d. Revalidate /profile/security/email
 * 5. Else (first confirmation — old email link clicked):
 *    a. Mark oldEmailConfirmed on the request
 *    b. Revalidate /profile/security/email
 * 6. Return success response
 *
 * @param input - Object with isComplete boolean determined by the client
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleEmailConfirmationAction({ isComplete: false });
 * if (!result.hasError) {
 *   // First confirmation recorded
 * }
 * ```
 */
export async function handleEmailConfirmationAction(input: { isComplete: boolean }) {
  return actionWrapper(async () => {
    const { authUser, dbUser } = await requireAuth();

    const activeRequest = await findActiveEmailChangeRequestData(dbUser.id);

    // No active request — already completed or cancelled, nothing to update
    if (!activeRequest) {
      return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED, null);
    }

    if (input.isComplete) {
      // Both confirmation links were clicked — finalize the email change
      await markNewEmailConfirmed(activeRequest.id);

      // Sync the new email into our database user record
      await updateUserData(dbUser.id, { email: authUser.email! });

      // Fire-and-forget: log email change completed activity — never block response
      try {
        void insertActivityLog({
          userId: dbUser.id,
          action: ACTIVITY_ACTIONS.EMAIL_CHANGE_COMPLETED,
          entityType: ENTITY_TYPES.USER,
          entityId: dbUser.id,
        });
      } catch (e) {
        console.error('[handleEmailConfirmationAction] Log error:', e);
      }

      revalidatePath('/profile/security/email');

      return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_COMPLETED, null);
    }

    // First confirmation — old email link was clicked
    await markOldEmailConfirmed(activeRequest.id);

    revalidatePath('/profile/security/email');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_REQUEST, null);
  });
}
