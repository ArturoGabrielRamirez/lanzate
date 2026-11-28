'use server';

import { revalidatePath } from 'next/cache';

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
 * Store Logout Server Action
 *
 * Closes only the session of the host it runs on (`scope: 'local'`): the
 * store the buyer is in. The root panel, the other stores and the other
 * devices stay signed in. The panel uses `handleLogoutAction` (global, closes
 * every session of the account) and must not use this one.
 *
 * Takes no parameters on purpose: the scope is written here, on the server,
 * so the browser cannot ask for a different one.
 *
 * Flow:
 * 1. Retrieve user identity before signing out
 * 2. Create Supabase client
 * 3. Sign out this host's session only
 * 4. Fire-and-forget: log USER_LOGOUT activity
 * 5. Revalidate root path (/)
 * 6. Return success response
 *
 * @returns ServerResponse indicating logout success or error
 */
export async function handleStoreLogoutAction() {
  return actionWrapper(async () => {
    // Retrieve user identity before signing out — session is cleared after signOut
    const authUser = await getAuthUser();
    const dbUser = authUser ? await getUserBySupabaseId(authUser.id).catch(() => null) : null;

    const supabase = await createClient();

    const { error } = await supabase.auth.signOut({ scope: 'local' });

    if (error) {
      console.error('[handleStoreLogoutAction] Supabase signOut error:', error);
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

    revalidatePath('/');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.LOGOUT, null);
  });
}
