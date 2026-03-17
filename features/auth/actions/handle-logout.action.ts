'use server';

import { revalidatePath } from 'next/cache';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Logout Server Action
 *
 * Clears the user's Supabase session and logs them out of the application.
 * After successful logout, the user is redirected to the home page (/).
 *
 * Flow:
 * 1. Retrieve user identity before signing out
 * 2. Create Supabase client
 * 3. Sign out the current user
 * 4. Fire-and-forget: log USER_LOGOUT activity
 * 5. Revalidate root path (/)
 * 6. Return success response
 *
 * @returns ServerResponse indicating logout success or error
 *
 * @example
 * ```tsx
 * const result = await handleLogoutAction();
 *
 * if (!result.hasError) {
 *   // Logout successful, redirect to home page
 *   redirect('/');
 * }
 * ```
 */
export async function handleLogoutAction() {
  return actionWrapper(async () => {
    // Retrieve user identity before signing out — session is cleared after signOut
    const authUser = await getAuthUser();
    const dbUser = authUser ? await getUserBySupabaseId(authUser.id).catch(() => null) : null;

    const supabase = await createClient();

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('[handleLogoutAction] Supabase signOut error:', error);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Fire-and-forget: log logout activity — never block logout response
    if (dbUser) {
      try {
        void insertActivityLog({
          userId: dbUser.id,
          action: ACTIVITY_ACTIONS.USER_LOGOUT,
          entityType: ENTITY_TYPES.USER,
          entityId: dbUser.id,
        });
      } catch (e) {
        console.error('[handleLogoutAction] Log error:', e);
      }
    }

    revalidatePath('/');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.LOGOUT, null);
  });
}
