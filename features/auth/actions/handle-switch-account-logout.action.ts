'use server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Switch Account Logout Server Action
 *
 * Only used by the "Continue as..." screen of the store session handoff
 * ("Use another account"). Closes the session of the root in THIS browser
 * (`scope: 'local'`): the panel on other devices and the sessions of the stores
 * stay open. Not `handleLogoutAction` (global, closes every device) and not
 * `handleStoreLogoutAction` (runs in a store and leaves the "signed out" mark).
 *
 * Takes no parameters on purpose: the scope is written here, on the server.
 * No `revalidatePath`: the screen is left with a full navigation to the login.
 *
 * @returns ServerResponse indicating logout success or error
 */
export async function handleSwitchAccountLogoutAction() {
  return actionWrapper(async () => {
    // Retrieve user identity before signing out — session is cleared after signOut
    const authUser = await getAuthUser();
    const dbUser = authUser ? await getUserBySupabaseId(authUser.id).catch(() => null) : null;

    const supabase = await createClient();

    const { error } = await supabase.auth.signOut({ scope: 'local' });

    if (error) {
      console.error('[handleSwitchAccountLogoutAction] Supabase signOut error:', error);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Fire-and-forget: log logout activity — never block logout response
    if (dbUser) {
      fireLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.USER_LOGOUT,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      });
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.LOGOUT, null);
  });
}
