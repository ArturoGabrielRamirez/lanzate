'use server';

import { revalidatePath } from 'next/cache';


import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

import type { UserIdentity } from '@supabase/supabase-js';

/**
 * Unlink Identity Server Action
 *
 * Removes a linked OAuth identity from the authenticated user's account.
 * After unlinking, the user can no longer sign in using that provider.
 *
 * Flow:
 * 1. Create Supabase client
 * 2. Call supabase.auth.unlinkIdentity with the provided identity
 * 3. On error: log and throw IDENTITY_UNLINK_FAILED
 * 4. Revalidate the security password page so the identity list refreshes
 * 5. Return success response
 *
 * @param identity - The Supabase UserIdentity object to unlink
 * @returns ServerResponse indicating success or failure
 *
 * @example
 * ```tsx
 * const result = await unlinkIdentityAction(identity);
 * if (!result.hasError) {
 *   // Identity successfully unlinked, page will refresh
 * }
 * ```
 */
export async function unlinkIdentityAction(identity: UserIdentity) {
  return actionWrapper(async () => {
    const supabase = await createClient();

    const { error } = await supabase.auth.unlinkIdentity(identity);

    if (error) {
      console.error('[unlinkIdentityAction] Supabase unlink error:', error);
      throw new Error(AUTH_ERROR_MESSAGES.IDENTITY_UNLINK_FAILED);
    }

    revalidatePath('/profile/security/password');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.IDENTITY_UNLINKED, null);
  });
}
