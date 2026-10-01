'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';

import {
  AUTH_DASHBOARD_ROUTE,
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { findUserByEmailData } from '@/features/auth/data/findUserByEmail.data';
import { signupSchema, type SignupInput } from '@/features/auth/schemas/auth.schema';
import { createUserService } from '@/features/auth/services';
import { WelcomeEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Signup Server Action
 *
 * Handles user registration with email and password.
 * Creates both a Supabase auth user and a database user record.
 *
 * Flow:
 * 1. Validate input with signupSchema
 * 2. Create Supabase auth user
 * 3. Create database user via createUserService (auto-generates username)
 * 4. Fire-and-forget: send WelcomeEmail
 * 5. Fire-and-forget: log USER_SIGNUP activity
 * 6. Revalidate /dashboard path
 * 7. Return success response
 *
 * @param input - Signup form data (email, password, confirmPassword)
 * @returns ServerResponse with user data or error
 *
 * @example
 * ```tsx
 * const result = await handleSignupAction({
 *   email: 'user@example.com',
 *   password: 'Password123',
 *   confirmPassword: 'Password123'
 * });
 *
 * if (!result.hasError) {
 *   // Signup successful, redirect to dashboard
 *   redirect('/dashboard');
 * }
 * ```
 */
export async function handleSignupAction(input: SignupInput, redirectTo?: string) {
  return actionWrapper(async () => {
    const validatedData = await signupSchema.validate(input);

    const { email, password } = validatedData;

    // Avoid creating a Supabase Auth user at all for the common retry case
    // (this email already has an account in our DB) — doesn't cover every
    // case (see the rollback below for the rest), but skips the Auth call
    // entirely for the one that's cheap to catch upfront.
    const existingUser = await findUserByEmailData(email);
    if (existingUser) {
      return formatError(AUTH_ERROR_MESSAGES.USER_ALREADY_EXISTS);
    }

    const supabase = await createClient();

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
    const locale = await getLocale();

    const safeRedirect = redirectTo?.startsWith('/') ? redirectTo : undefined
    const callbackUrl = safeRedirect
      ? `${siteUrl}/auth/callback?locale=${locale}&redirect=${encodeURIComponent(safeRedirect)}`
      : `${siteUrl}/auth/callback?locale=${locale}`

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: callbackUrl,
      },
    });

    if (authError) {
      console.error('[handleSignupAction] Supabase auth error:', authError);
      if (authError.status === 429) {
        return formatError(AUTH_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED);
      }
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    if (!authData.user) {
      throw new Error(AUTH_ERROR_MESSAGES.GENERIC_ERROR);
    }

    let dbUser;
    try {
      dbUser = await createUserService({
        email,
        supabaseId: authData.user.id,
      });
    } catch (error) {
      // Roll back the Supabase Auth user so a retry with the same email
      // doesn't land on an orphaned account with no way forward.
      // deleteAuthUserData never throws (logs internally), so this can't
      // mask the original error below.
      await deleteAuthUserData(authData.user.id);
      throw error;
    }

    // Fire-and-forget: send welcome email — never block signup response
    sendEmail({
      to: email,
      subject: '¡Bienvenido a Lanzate!',
      react: WelcomeEmail({ email }),
    }).catch((e) => console.error('[handleSignupAction] Email send error:', e));

    // Fire-and-forget: log signup activity — never block signup response
    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.USER_SIGNUP,
      entityType: ENTITY_TYPES.USER,
      entityId: dbUser.id,
    });

    revalidatePath(AUTH_DASHBOARD_ROUTE);

    return formatSuccess(AUTH_SUCCESS_MESSAGES.SIGNUP, {
      user: dbUser,
      authUser: authData.user,
    });
  });
}
