'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { STORE_SESSION_LOGOUT_MARK_TTL_S } from '@/features/auth/constants/store-session.constants';
import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { parseStoreHost } from '@/features/auth/utils/store-session-host';
import { readStoreSessionRequestBase } from '@/features/auth/utils/store-session-request';
import {
  getStoreSessionLogoutMarkCookieName,
  getStoreSessionLogoutMarkCookieOptions,
} from '@/features/auth/utils/store-session-response';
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
 * 5. Leave the "signed out on purpose" mark when the host is a store (4.4)
 * 6. Revalidate root path (/)
 * 7. Return success response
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

    // Mark "signed out on purpose" on this store host so `start` can ask which account to use.
    // An improvement, not a condition: if it fails the logout still succeeds.
    try {
      const base = readStoreSessionRequestBase(await headers(), '');
      if (parseStoreHost(base.host)) {
        (await cookies()).set(
          getStoreSessionLogoutMarkCookieName(base.origin),
          '1',
          getStoreSessionLogoutMarkCookieOptions(base.origin, STORE_SESSION_LOGOUT_MARK_TTL_S),
        );
      }
    } catch {
      console.error('[store-session] logout mark not set');
    }

    revalidatePath('/');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.LOGOUT, null);
  });
}
