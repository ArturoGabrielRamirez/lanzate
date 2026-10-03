'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import {
  AUTH_DASHBOARD_ROUTE,
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
} from '@/features/auth/constants';
import { getUserBySupabaseId } from '@/features/auth/data';
import { loginSchema, type LoginInput } from '@/features/auth/schemas/auth.schema';
import { createUserService } from '@/features/auth/services';
import { isNewUser } from '@/features/auth/utils/is-new-user';
import { WelcomeEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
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
export async function handleLoginAction(input: LoginInput, locale = 'es') {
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
    // Self-heals the rare case where the `users` row was never created —
    // e.g. the user confirmed their signup email in a different browser
    // than the one that started the signup (breaks the PKCE code exchange
    // in app/auth/callback/route.ts, the normal place this row gets
    // created) but Supabase itself still marks the email confirmed, so they
    // can reach this point. Without this fallback they'd be stuck logged
    // into Supabase with no way to ever use the app.
    let dbUser;
    try {
      dbUser = await getUserBySupabaseId(authData.user.id);
    } catch {
      try {
        dbUser = await createUserService({
          email: authData.user.email!,
          supabaseId: authData.user.id,
        });
      } catch (createError) {
        // signInWithPassword already set a session before this block ran —
        // a session must never outlive a failed self-heal. proxy.ts's
        // "authenticated" check is session-only (no DB lookup, by design,
        // for performance), so a lingering session with no `users` row
        // bounces this person between /login and /dashboard forever (proxy
        // sends them away from /login because they're "authenticated";
        // requireAuth() in the private layout sends them back because
        // there's no dbUser) — and any other getUserBySupabaseId call site
        // without its own try/catch (e.g. the invite-acceptance page,
        // app/[locale]/(public)/invite/[token]/page.tsx) throws unhandled
        // on them in the meantime. Mirrors the same rollback the OAuth
        // callback already does on creation failure.
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
          console.error('[handleLoginAction] Error signing out after failed self-heal:', signOutError);
        }
        throw createError;
      }

      // Mirror the same side effects handleSignupAction/the OAuth callback's
      // creation branch fire for a brand-new account — self-heal IS a
      // first-time signup, just arriving through login instead.
      sendEmail({
        to: dbUser.email,
        subject: '¡Bienvenido a Lanzate!',
        react: WelcomeEmail({ email: dbUser.email }),
      }).catch((e) => console.error('[handleLoginAction] Welcome email error:', e));

      fireLog({
        userId: dbUser.id,
        action: ACTIVITY_ACTIONS.USER_SIGNUP,
        entityType: ENTITY_TYPES.USER,
        entityId: dbUser.id,
      });
    }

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
    const claimableCount = await countClaimableOrdersByEmailData(
      authData.user.email!,
      dbUser.claimPromptDismissedAt,
    );
    if (claimableCount > 0) {
      claimRedirect = `/${locale}/profile/my-orders/claim`;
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
