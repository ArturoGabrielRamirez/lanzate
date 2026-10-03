'use server';

import { getLocale } from 'next-intl/server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { findUserByEmailData } from '@/features/auth/data/findUserByEmail.data';
import { signupSchema, type SignupInput } from '@/features/auth/schemas/auth.schema';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Signup Server Action
 *
 * Handles user registration with email and password. Only creates the
 * Supabase Auth user here — the `users` DB row is created lazily in
 * app/auth/callback/route.ts, the first time the account is actually
 * authenticated (confirmation link click or, as a fallback, the first
 * successful login). Mirrors how OAuth has always worked, and means an
 * email that's never confirmed never permanently reserves a row in our own
 * table (docs/account-store-branch-lifecycle.md §1.1, "cuenta sin confirmar
 * bloquea el email para siempre").
 *
 * Flow:
 * 1. Validate input with signupSchema
 * 2. Pre-check: if a confirmed account already exists for this email, fail
 *    fast without calling Supabase at all
 * 3. Create the Supabase Auth user (unconfirmed, pending email confirmation)
 * 4. Return success — the client shows a "check your email" screen
 *
 * @param input - Signup form data (email, password, confirmPassword)
 * @returns ServerResponse with the Supabase Auth user or error
 */
export async function handleSignupAction(input: SignupInput, redirectTo?: string) {
  return actionWrapper(async () => {
    const validatedData = await signupSchema.validate(input);

    const { email, password } = validatedData;

    // Avoid creating a Supabase Auth user at all for the common retry case
    // (this email already has a confirmed account in our DB).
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

    return formatSuccess(AUTH_SUCCESS_MESSAGES.SIGNUP, {
      authUser: authData.user,
    });
  });
}
