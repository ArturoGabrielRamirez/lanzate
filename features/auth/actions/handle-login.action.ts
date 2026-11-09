'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import {
  AUTH_DASHBOARD_ROUTE,
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { loginSchema, type LoginInput } from '@/features/auth/schemas/auth.schema';
import { ensureDbUserService } from '@/features/auth/services';
import { isNewUser } from '@/features/auth/utils/is-new-user';
import { normalizeEmail } from '@/features/auth/utils/normalizeEmail';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import { countClaimableOrdersByEmailData } from '@/features/storefront/orders/data/count-claimable-orders-by-email.data';
import { createClient } from '@/lib/supabase/server';

/**
 * Login Server Action
 *
 * Handles user authentication with email and password.
 * Authenticates via Supabase Auth.
 *
 * Flow:
 * 1. Validate input with loginSchema
 * 2. Sign in via Supabase Auth
 * 3. Retrieve database user via getUserBySupabaseId
 * 4. Fire-and-forget: log USER_LOGIN activity
 * 5. Revalidate /dashboard path
 * 6. Return success response
 *
 * @param input - Login form data (email, password)
 * @returns ServerResponse with auth user data or error
 *
 * @example
 * ```tsx
 * const result = await handleLoginAction({
 *   email: 'user@example.com',
 *   password: 'Password123'
 * });
 *
 * if (!result.hasError) {
 *   // Login successful, redirect to dashboard
 *   redirect('/dashboard');
 * }
 * ```
 */
export async function handleLoginAction(input: LoginInput, locale = 'es', redirectTo?: string) {
  let claimRedirect: string | null = null;

  const result = await actionWrapper(async () => {
    const validatedData = await loginSchema.validate(input);

    const { email, password } = validatedData;

    const supabase = await createClient();

    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (authError) {
      console.error('[handleLoginAction] Supabase auth error:', authError);
      if (authError.code === 'email_not_confirmed') {
        throw new Error(AUTH_ERROR_MESSAGES.EMAIL_NOT_CONFIRMED);
      }
      throw new Error(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
    }

    if (!authData.user) {
      throw new Error(AUTH_ERROR_MESSAGES.INVALID_CREDENTIALS);
    }

    // Retrieve database user to get the internal user ID for the log entry.
    // ensureDbUserService self-heals the rare case where the `users` row was
    // never created — e.g. the user confirmed their signup email in a
    // different browser than the one that started the signup (breaks the
    // PKCE code exchange in app/auth/callback/route.ts, the normal place
    // this row gets created) but Supabase itself still marks the email
    // confirmed, so they can reach this point — and signs the session back
    // out if even that self-heal fails, so a session never outlives a
    // missing `users` row (see ensure-db-user.service.ts for why that
    // invariant matters).
    const dbUser = await ensureDbUserService(supabase, authData.user);

    // Fire-and-forget: log login activity — never block login response
    fireLog({
      userId: dbUser.id,
      action: ACTIVITY_ACTIONS.USER_LOGIN,
      entityType: ENTITY_TYPES.USER,
      entityId: dbUser.id,
    });

    revalidatePath(AUTH_DASHBOARD_ROUTE);

    // Check for claimable anonymous orders — set flag; redirect() is called
    // outside actionWrapper so Next.js handles it cleanly without a toast error.
    // Normalized the same way app/auth/callback/route.ts does before this
    // exact same lookup — loginSchema's emailField already normalizes the
    // INPUT the user typed, but authData.user.email is whatever Supabase
    // actually has stored for the account, which can still carry mixed case
    // for an identity created before normalizeEmail existed (see
    // ensure-db-user.service.ts) — without this, the same account could get
    // a different claimable-orders result depending on whether it logs in
    // via password here or via OAuth/confirmation in the callback.
    const claimableCount = await countClaimableOrdersByEmailData(
      normalizeEmail(authData.user.email!),
      dbUser.claimPromptDismissedAt,
    );
    if (claimableCount > 0) {
      // Keeps where the buyer was headed (e.g. back to a store) for the
      // claim page's "Volver" button, same as app/auth/callback/route.ts
      const safeRedirect = safeAuthRedirectValue(redirectTo);
      claimRedirect = safeRedirect
        ? `/${locale}/profile/my-orders/claim?redirect=${encodeURIComponent(safeRedirect)}`
        : `/${locale}/profile/my-orders/claim`;
    }

    const loginMessage = isNewUser(dbUser.createdAt)
      ? AUTH_SUCCESS_MESSAGES.LOGIN_FIRST_TIME
      : AUTH_SUCCESS_MESSAGES.LOGIN;

    return formatSuccess(loginMessage, {
      user: authData.user,
      session: authData.session,
    });
  });

  // redirect() must be called outside try/catch so Next.js can handle it
  // without the Form component catching it as a NEXT_REDIRECT error toast.
  if (claimRedirect) {
    redirect(claimRedirect);
  }

  return result;
}
