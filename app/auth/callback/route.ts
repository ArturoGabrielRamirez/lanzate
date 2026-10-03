import { NextResponse } from 'next/server';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { getUserBySupabaseId, updateUserData } from '@/features/auth/data';
import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { createUserService } from '@/features/auth/services';
import { normalizeEmail } from '@/features/auth/utils/normalizeEmail';
import { WelcomeEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { fireLog } from '@/features/global/utils/fire-log';
import { countClaimableOrdersByEmailData } from '@/features/storefront/orders/data/count-claimable-orders-by-email.data';
import { createClient } from '@/lib/supabase/server';

/**
 * OAuth Callback Route Handler
 *
 * Handles OAuth callback from Supabase after user completes authentication
 * with Google OAuth provider.
 *
 * Flow:
 * 1. Extract authorization code and locale from URL params
 * 2. Validate locale (es/en) with fallback to 'es'
 * 3. Exchange code for session with Supabase
 * 4. Get authenticated user
 * 5. Check if user exists in database
 * 6. Create database user if first login (auto-generate username)
 * 7. Count anonymous orders matching the user's email (cross-store)
 * 8. If claimable orders exist: redirect to /{locale}/profile/my-orders/claim?count={n}
 * 9. Otherwise: redirect to accept-terms (first login) or dashboard
 *
 * @param request - The incoming request with OAuth callback params
 * @returns NextResponse with redirect to claim page, dashboard, or login
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const errorDescription = url.searchParams.get('error_description');

  // Extract locale from query parameter first (passed from OAuth flow)
  // Fallback to extracting from pathname, then default to 'es'
  const localeFromQuery = url.searchParams.get('locale');
  const pathSegments = url.pathname.split('/').filter(Boolean);
  const localeFromPath = pathSegments[0];

  // Validate locale is one of the supported locales
  const validLocales = ['es', 'en'];
  const locale = (localeFromQuery && validLocales.includes(localeFromQuery))
    ? localeFromQuery
    : (localeFromPath && validLocales.includes(localeFromPath))
    ? localeFromPath
    : 'es'; // Default fallback

  // Handle OAuth errors (e.g., user cancelled)
  if (error) {
    console.error('OAuth error:', error, errorDescription);

    // Detect if user cancelled the OAuth flow
    const cancellationErrors = ['access_denied', 'user_cancelled_authorize'];
    const isCancellation = cancellationErrors.includes(error.toLowerCase());

    if (isCancellation) {
      // Redirect to login with info message
      const loginUrl = new URL(`/${locale}/login`, url.origin);
      loginUrl.searchParams.set('info', 'oauth_cancelled');
      return NextResponse.redirect(loginUrl);
    }

    // Redirect to login with error
    const loginUrl = new URL(`/${locale}/login`, url.origin);
    loginUrl.searchParams.set('error', 'oauth_error');
    loginUrl.searchParams.set('message', errorDescription || 'OAuth authentication failed');
    return NextResponse.redirect(loginUrl);
  }

  // Validate authorization code exists
  if (!code) {
    console.error('No authorization code provided in OAuth callback');
    const loginUrl = new URL(`/${locale}/login`, url.origin);
    loginUrl.searchParams.set('error', 'missing_code');
    loginUrl.searchParams.set('message', 'Authorization code not provided');
    return NextResponse.redirect(loginUrl);
  }

  try {
    // Create Supabase client
    const supabase = await createClient();

    // Exchange authorization code for session
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      console.error('Error exchanging code for session:', exchangeError);
      const loginUrl = new URL(`/${locale}/login`, url.origin);
      loginUrl.searchParams.set('error', 'exchange_failed');
      loginUrl.searchParams.set('message', 'Failed to complete authentication');
      return NextResponse.redirect(loginUrl);
    }

    // Get authenticated user
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error('Error getting user after OAuth:', userError);
      const loginUrl = new URL(`/${locale}/login`, url.origin);
      loginUrl.searchParams.set('error', 'user_fetch_failed');
      loginUrl.searchParams.set('message', 'Failed to retrieve user information');
      return NextResponse.redirect(loginUrl);
    }

    // Check if user exists in database
    let dbUser = null;
    try {
      dbUser = await getUserBySupabaseId(user.id);
    } catch (error) {
      // User doesn't exist in database - this is expected for first OAuth login
      dbUser = null;
    }

    // Extract display name from OAuth provider metadata (Google sends full_name)
    const oauthDisplayName =
      (user.user_metadata?.full_name as string | undefined) ??
      (user.user_metadata?.name as string | undefined) ??
      null;

    // Normalized once here because this is the one place an OAuth email
    // enters the app with no Yup schema in between (the password path
    // already normalizes via emailField's .lowercase().trim()) — keeps
    // both paths storing/matching the same real-world address the same way
    // (docs/account-store-branch-lifecycle.md §1.1, "normalización de email
    // inconsistente entre los dos caminos de signup").
    const normalizedEmail = user.email ? normalizeEmail(user.email) : null;

    // Create database user on first authenticated arrival — covers OAuth's
    // first login AND email/password signup's first confirmation click
    // (handleSignupAction only creates the Supabase Auth user; the `users`
    // row is created lazily here, the first time the account is actually
    // confirmed — see docs/account-store-branch-lifecycle.md §1.1).
    if (!dbUser && normalizedEmail) {
      try {
        const newDbUser = await createUserService({
          email: normalizedEmail,
          supabaseId: user.id,
          displayName: oauthDisplayName,
        });
        dbUser = newDbUser;
        console.log('Created new database user on first callback arrival:', normalizedEmail);

        // Fire-and-forget: mirror the same events as email/password signup
        sendEmail({
          to: normalizedEmail,
          subject: '¡Bienvenido a Lanzate!',
          react: WelcomeEmail({ email: normalizedEmail }),
        }).catch((e) => console.error('[OAuth callback] Welcome email error:', e));

        fireLog({
          userId: newDbUser.id,
          action: ACTIVITY_ACTIONS.USER_SIGNUP,
          entityType: ENTITY_TYPES.USER,
          entityId: newDbUser.id,
        });
      } catch (createError) {
        console.error('Error creating database user:', createError);

        // Supabase already created the Auth user (and this request's
        // session) before this code ran — unlike the email/password path,
        // there's no "don't create it in the first place" option here.
        // Roll both back so a retry doesn't land on a dangling, signed-in
        // session with no account behind it.
        await deleteAuthUserData(user.id);
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) {
          console.error('Error signing out after failed user creation:', signOutError);
        }

        const isDuplicateEmail = createError instanceof Error &&
          createError.message === AUTH_ERROR_MESSAGES.USER_ALREADY_EXISTS;

        const loginUrl = new URL(`/${locale}/login`, url.origin);
        loginUrl.searchParams.set('error', 'user_creation_failed');
        loginUrl.searchParams.set(
          'message',
          isDuplicateEmail ? 'email_already_exists' : 'account_creation_failed'
        );
        return NextResponse.redirect(loginUrl);
      }
    }

    // Sync displayName from OAuth metadata for existing users that don't have one yet
    if (dbUser && !dbUser.displayName && oauthDisplayName) {
      updateUserData(dbUser.id, { displayName: oauthDisplayName }).catch((e) =>
        console.error('[OAuth callback] displayName sync error:', e),
      );
    }

    // ── Extract optional post-auth redirect destination ───────────────────
    const redirectParam = url.searchParams.get('redirect')
    const safeRedirect = redirectParam?.startsWith('/') ? redirectParam : null

    // ── Check for claimable anonymous orders ──────────────────────────────
    // dbUser is non-null here (either pre-existing or just created above),
    // except on the rare path where email lookup itself failed — treat
    // that as "never dismissed" rather than skip the check.
    if (normalizedEmail) {
      const claimableCount = await countClaimableOrdersByEmailData(
        normalizedEmail,
        dbUser?.claimPromptDismissedAt ?? null,
      );

      if (claimableCount > 0) {
        const claimUrl = new URL(`/${locale}/profile/my-orders/claim`, url.origin);
        claimUrl.searchParams.set('count', String(claimableCount));
        if (safeRedirect) claimUrl.searchParams.set('redirect', safeRedirect);
        return NextResponse.redirect(claimUrl);
      }
    }

    // ── Final redirect ────────────────────────────────────────────────────
    if (safeRedirect) {
      return NextResponse.redirect(new URL(safeRedirect, url.origin));
    }

    // Redirect based on terms acceptance: new users (dbUser.termsAcceptedVersion
    // defaults to 0 at creation) and existing users who haven't accepted terms
    // yet both go to accept-terms first. The `!dbUser` fallback only matters if
    // normalizedEmail was null (no email on the Supabase user at all).
    const needsTerms = !dbUser || dbUser.termsAcceptedVersion === 0;
    const redirectUrl = new URL(`/${locale}/${needsTerms ? 'accept-terms' : 'dashboard'}`, url.origin);
    return NextResponse.redirect(redirectUrl);

  } catch (unexpectedError) {
    console.error('Unexpected error in OAuth callback:', unexpectedError);
    const loginUrl = new URL(`/${locale}/login`, url.origin);
    loginUrl.searchParams.set('error', 'unexpected_error');
    loginUrl.searchParams.set('message', 'An unexpected error occurred during authentication');
    return NextResponse.redirect(loginUrl);
  }
}
