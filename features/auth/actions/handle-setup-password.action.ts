'use server';

import { revalidatePath } from 'next/cache';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@/features/auth/schemas/auth.schema';
import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

// SetupPasswordInput is an alias for ResetPasswordInput (same two fields: password + confirmPassword)
export type SetupPasswordInput = ResetPasswordInput;

/**
 * Setup Password Server Action
 *
 * Allows an OAuth-only user (e.g. Google) to set up a password for the first time,
 * enabling them to also log in with email and password.
 * No reauthentication step since the user has no existing password.
 *
 * Flow:
 * 1. Validate input with resetPasswordSchema (password, confirmPassword)
 * 2. Call requireAuth() to get the authenticated user
 * 3. Update password via Supabase Auth updateUser method (adds email identity)
 * 4. Fire-and-forget: log PASSWORD_SETUP activity
 * 5. Revalidate /profile/security path
 * 6. Return success response
 *
 * @param input - Setup password form data (password, confirmPassword)
 * @returns ServerResponse indicating success or error
 *
 * @example
 * ```tsx
 * const result = await handleSetupPasswordAction({
 *   password: 'NewPassword123',
 *   confirmPassword: 'NewPassword123'
 * });
 *
 * if (!result.hasError) {
 *   // Password set up successfully — user can now log in with email + password
 * }
 * ```
 */
export async function handleSetupPasswordAction(input: SetupPasswordInput) {
  return actionWrapper(async () => {
    const validatedData = await resetPasswordSchema.validate(input);

    const { password } = validatedData;

    const { dbUser } = await requireAuth();

    const supabase = await createClient();

    const { error: updateError } = await supabase.auth.updateUser({
      password,
      data: { has_password: true },
    });

    if (updateError) {
      console.error('[handleSetupPasswordAction] Supabase update error:', updateError);
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    // Fire-and-forget: log password setup activity — never block response
    try {
      void insertActivityLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.PASSWORD_SETUP,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      });
    } catch (e) {
      console.error('[handleSetupPasswordAction] Log error:', e);
    }

    revalidatePath('/profile/security');

    return formatSuccess(AUTH_SUCCESS_MESSAGES.PASSWORD_SETUP, null);
  });
}
