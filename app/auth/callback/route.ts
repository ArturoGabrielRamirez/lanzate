import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';
import { getUserBySupabaseId, updateUserData } from '@/features/auth/data';
import { deleteAuthUserData } from '@/features/auth/data/delete-auth-user.data';
import { ensureDbUserService } from '@/features/auth/services';
import { buildCallbackLoginUrl } from '@/features/auth/utils/build-callback-login-url';
import { normalizeEmail } from '@/features/auth/utils/normalizeEmail';
import { resolveAuthRedirect, safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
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
 * Every redirect back to login (cancelled flow, OAuth error, missing code,
 * failed exchange, user not read, user not created, unexpected error) keeps the
 * safe `?redirect=` so the requested destination is not lost.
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

  // ── Optional post-auth redirect destination ───────────────────────────────
  // A path of this site, or the full address of a page of the app's domain
  // or one of its stores (a buyer who signed in from a store subdomain,
  // sales-bajo-checkout-unused-settings.md). Anything else is ignored.
  // Read once, before the error branches, so every redirect to login can keep it.
  // Outside the try on purpose, but it cannot throw: resolveAuthRedirect catches its own `new URL`.
  // This is the callback's only validation; buildCallbackLoginUrl re-checks only as a defensive idempotent pass.
  const safeRedirect = safeAuthRedirectValue(url.searchParams.get('redirect')) ?? null;

  // Handle OAuth errors (e.g., user cancelled)
  if (error) {
    console.error('OAuth error:', error, errorDescription);

    // Detect if user cancelled the OAuth flow
    const cancellationErrors = ['access_denied', 'user_cancelled_authorize'];
    const isCancellation = cancellationErrors.includes(error.toLowerCase());

    if (isCancellation) {
      // Redirect to login with info message
      return NextResponse.redirect(
        buildCallbackLoginUrl(url.origin, locale, { info: 'oauth_cancelled' }, safeRedirect),
      );
    }

    // Redirect to login with error
    return NextResponse.redirect(
      buildCallbackLoginUrl(
        url.origin,
        locale,
        { error: 'oauth_error', message: errorDescription || 'OAuth authentication failed' },
        safeRedirect,
      ),
    );
  }

  // Validate authorization code exists
  if (!code) {
    console.error('No authorization code provided in OAuth callback');
    return NextResponse.redirect(
      buildCallbackLoginUrl(
        url.origin,
        locale,
        { error: 'missing_code', message: 'Authorization code not provided' },
        safeRedirect,
      ),
    );
  }

  try {
    // Create Supabase client
    const supabase = await createClient();

    // Exchange authorization code for session
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      console.error('Error exchanging code for session:', exchangeError);
      return NextResponse.redirect(
        buildCallbackLoginUrl(
          url.origin,
          locale,
          { error: 'exchange_failed', message: 'Failed to complete authentication' },
          safeRedirect,
        ),
      );
    }

    // Get authenticated user
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error('Error getting user after OAuth:', userError);
      return NextResponse.redirect(
        buildCallbackLoginUrl(
          url.origin,
          locale,
          { error: 'user_fetch_failed', message: 'Failed to retrieve user information' },
          safeRedirect,
        ),
      );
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
        // Capture signup IP and user-agent once, at the moment the account
        // row is first created, for legal/fraud-evidence purposes.
        // x-forwarded-for may be a comma-separated list (proxy chain) —
        // take only the first entry (the original client IP).
        const reqHeaders = await headers();
        const rawIp = reqHeaders.get('x-forwarded-for') ?? reqHeaders.get('x-real-ip') ?? null;
        const signupIpAddress = rawIp ? rawIp.split(',')[0].trim() : null;
        const signupUserAgent = reqHeaders.get('user-agent') ?? null;

        // ensureDbUserService re-checks for a concurrent winner before
        // giving up (two logins for the same OAuth identity racing their
        // first-ever arrival here — e.g. a double-clicked "Sign in with
        // Google" button) and, if it still can't resolve/create the row,
        // signs the session out itself before throwing — see
        // ensure-db-user.service.ts. Without that internal race check,
        // deleteAuthUserData below would delete the *winner's* Auth
        // identity too, since both requests share the same user.id.
        dbUser = await ensureDbUserService(supabase, user, { displayName: oauthDisplayName, signupIpAddress, signupUserAgent });
        console.log('Created new database user on first callback arrival:', normalizedEmail);
      } catch (createError) {
        console.error('Error creating database user:', createError);

        // By this point ensureDbUserService has already ruled out the race
        // above and signed the session out — this is a genuine failure, so
        // it's safe to also delete the just-created Auth user (unlike the
        // other callers of ensureDbUserService, this is a brand-new OAuth
        // login, not an existing account) so a retry doesn't bump into a
        // confirmed-but-broken identity.
        await deleteAuthUserData(user.id);

        const isDuplicateEmail = createError instanceof Error &&
          createError.message === AUTH_ERROR_MESSAGES.USER_ALREADY_EXISTS;

        return NextResponse.redirect(
          buildCallbackLoginUrl(
            url.origin,
            locale,
            {
              error: 'user_creation_failed',
              message: isDuplicateEmail ? 'email_already_exists' : 'account_creation_failed',
            },
            safeRedirect,
          ),
        );
      }
    }

    // Sync displayName from OAuth metadata for existing users that don't have one yet
    if (dbUser && !dbUser.displayName && oauthDisplayName) {
      updateUserData(dbUser.id, { displayName: oauthDisplayName }).catch((e) =>
        console.error('[OAuth callback] displayName sync error:', e),
      );
    }

    // ── Work out where this login/signup would otherwise land ─────────────
    // Kept locale-free (same convention `redirect`/`safeRedirect` already
    // use in this route) so it can be handed to the client's locale-aware
    // router as-is once accept-terms is done, with no double-prefixing.
    let destinationPath: string;
    if (normalizedEmail) {
      // dbUser is non-null here (either pre-existing or just created above),
      // except on the rare path where email lookup itself failed — treat
      // that as "never dismissed" rather than skip the check.
      const claimableCount = await countClaimableOrdersByEmailData(
        normalizedEmail,
        dbUser?.claimPromptDismissedAt ?? null,
      );

      if (claimableCount > 0) {
        const claimParams = new URLSearchParams({ count: String(claimableCount) });
        if (safeRedirect) claimParams.set('redirect', safeRedirect);
        destinationPath = `/profile/my-orders/claim?${claimParams.toString()}`;
      } else {
        destinationPath = safeRedirect ?? '/dashboard';
      }
    } else {
      destinationPath = safeRedirect ?? '/dashboard';
    }

    // Terms gate wraps the destination above — new users
    // (dbUser.termsAcceptedVersion defaults to 0 at creation) go to
    // accept-terms FIRST, carrying the real destination through as
    // `?redirect=`, instead of racing ahead of it like before. Previously
    // `safeRedirect`/the claimable-orders redirect were checked (and
    // returned) before this, so a brand-new signup via a store-invitation
    // link (`redirect=/invite/[token]`) could land on `/invite/[token]` —
    // a (public) route the (private) layout's own re-check never covers —
    // and accept the invitation (joining someone else's store as an
    // employee) before ever seeing the Terms
    // (docs/account-store-branch-lifecycle.md §7, hallazgo 10). The
    // `!dbUser` fallback only matters if normalizedEmail was null (no email
    // on the Supabase user at all).
    const needsTerms = !dbUser || dbUser.termsAcceptedVersion === 0 || !dbUser.birthDate;
    if (needsTerms) {
      const acceptTermsUrl = new URL(`/${locale}/accept-terms`, url.origin);
      acceptTermsUrl.searchParams.set('redirect', destinationPath);
      return NextResponse.redirect(acceptTermsUrl);
    }

    // A full address (back to a store) already carries its own host and locale
    const destination = resolveAuthRedirect(destinationPath);
    if (destination?.kind === 'url') return NextResponse.redirect(destination.value);
    return NextResponse.redirect(new URL(`/${locale}${destinationPath}`, url.origin));

  } catch (unexpectedError) {
    console.error('Unexpected error in OAuth callback:', unexpectedError);
    return NextResponse.redirect(
      buildCallbackLoginUrl(
        url.origin,
        locale,
        { error: 'unexpected_error', message: 'An unexpected error occurred during authentication' },
        safeRedirect,
      ),
    );
  }
}
