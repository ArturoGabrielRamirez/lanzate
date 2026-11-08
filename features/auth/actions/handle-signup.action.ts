'use server';

import { getLocale } from 'next-intl/server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { findUserByEmailData } from '@/features/auth/data/findUserByEmail.data';
import { signupSchema, type SignupInput } from '@/features/auth/schemas/auth.schema';
import { ensureDbUserService } from '@/features/auth/services';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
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

    // NEXT_PUBLIC_APP_URL is the one base-URL env var actually configured
    // for this app (.env.example, email-templates/constants.ts, the
    // Facebook data-deletion webhook, MercadoPago checkout/marketplace) —
    // NEXT_PUBLIC_SITE_URL was a one-off name used only here, never set
    // anywhere, silently falling back to localhost in any environment that
    // doesn't happen to define it (docs/account-store-branch-lifecycle.md
    // §7, hallazgo 25).
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app';
    const locale = await getLocale();

    const safeRedirect = safeAuthRedirectValue(redirectTo)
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

    // Everything above assumes the Supabase project requires email
    // confirmation, so signUp() never returns an active session — that's
    // an external dashboard setting this code can't verify, not something
    // guaranteed by the code itself. If it's ever off (misconfigured, or a
    // fresh environment nobody set up yet), signUp() returns a session
    // immediately and nothing else would ever create the `users` row for
    // it — unlike the normal confirm-later path, there's no callback hit
    // and no later login to self-heal through. Defend it here directly:
    // resolve/create the row right now, and if that fails, undo both the
    // session AND the just-created Auth user (safe here — this is a
    // brand-new signup, not an existing account) so a retry doesn't bump
    // into a confirmed-but-broken identity.
    if (authData.session) {
      try {
        await ensureDbUserService(supabase, authData.user);
      } catch (createError) {
        await deleteAuthUserData(authData.user.id);
        throw createError;
      }
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.SIGNUP, {
      authUser: authData.user,
    });
  });
}
