'use server';

import { revalidatePath } from 'next/cache';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import {
  findActiveEmailChangeRequestData,
  updateEmailChangeRequestData,
} from '@/features/auth/data';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';

/**
 * Cancel Email Change Server Action
 *
 * Cancels a pending email change request by marking it as cancelled.
 * Note: There is no Supabase SDK method to revoke pending email change tokens.
 * The record is simply marked cancelled so the UI stops showing the pending state.
 * The Supabase confirmation tokens will expire on their own.
 *
 * Flow:
 * 1. Call requireAuth() to get dbUser
 * 2. Find the active EmailChangeRequest
 * 3. If none found: throw EMAIL_CHANGE_NOT_FOUND error
 * 4. Mark request as cancelled (set cancelledAt = now)
 * 5. Fire-and-forget: log EMAIL_CHANGE_CANCELLED activity
 * 6. Revalidate /profile/security/email path
 * 7. Return success response
 *
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleCancelEmailChangeAction();
 * if (!result.hasError) {
 *   // Email change request cancelled successfully
 * }
 * ```
 */
export async function handleCancelEmailChangeAction() {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const pendingRequest = await findActiveEmailChangeRequestData(dbUser.id);

    if (!pendingRequest) {
      throw new Error(AUTH_ERROR_MESSAGES.EMAIL_CHANGE_NOT_FOUND);
    }

    await updateEmailChangeRequestData(pendingRequest.id, { cancelledAt: new Date() });

    // Fire-and-forget: log email change cancelled activity — never block response
    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.EMAIL_CHANGE_CANCELLED,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      });
    } catch (e) {
      console.error('[handleCancelEmailChangeAction] Log error:', e);
    }

    revalidatePath('/profile/security/email');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.EMAIL_CHANGE_CANCELLED, null);
  });
}
