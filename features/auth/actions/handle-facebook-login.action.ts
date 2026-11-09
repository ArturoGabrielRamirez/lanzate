'use server';

import {
  AUTH_ERROR_MESSAGES,
  AUTH_SUCCESS_MESSAGES,
  FACEBOOK_OAUTH_PROVIDER,
} from '@/features/auth/constants';
import { safeAuthRedirectValue } from '@/features/auth/utils/resolve-auth-redirect';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { createClient } from '@/lib/supabase/server';

/**
 * Facebook OAuth Login Server Action
 *
 * Initiates the Facebook OAuth authentication flow with Supabase.
 * Returns a redirect URL that the client should navigate to for OAuth.
 *
 * Flow:
 * 1. Create Supabase client
 * 2. Initiate OAuth flow with Facebook provider
 * 3. Validate that a redirect URL was returned
 * 4. Return redirect URL for OAuth
 *
 * @param locale - The user's locale preference ('es' or 'en')
 * @param redirectTo - Optional post-auth destination (same `?redirect=`
 *   convention as handleSignupAction/handleLoginAction) — without this, the
 *   OAuth buttons silently dropped whatever `?redirect=` the login/signup
 *   page had (invite-acceptance links, the storefront's "log in to see your
 *   orders" prompts, the post-checkout signup nudge, etc.), unlike every
 *   other entry point into this flow
 *   (docs/account-store-branch-lifecycle.md §7, hallazgo 21).
 * @returns ServerResponse with OAuth redirect URL
 *
 * @example
 * ```tsx
 * const result = await handleFacebookLoginAction('en', '/invite/abc123');
 *
 * if (!result.hasError && result.payload?.url) {
 *   // Redirect user to Facebook OAuth page
 *   window.location.href = result.payload.url;
 * }
 * ```
 */
export async function handleFacebookLoginAction(locale: string = 'es', redirectTo?: string) {
  return actionWrapper(async () => {
    const supabase = await createClient();

    // NEXT_PUBLIC_APP_URL is the one base-URL env var actually configured
    // for this app — NEXT_PUBLIC_BASE_URL was a one-off name used only by
    // the OAuth actions, never set anywhere, silently falling back to
    // localhost in any environment that doesn't happen to define it
    // (docs/account-store-branch-lifecycle.md §7, hallazgo 25).
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://lanzate.app';
    const safeRedirect = safeAuthRedirectValue(redirectTo);
    const redirectUrl = safeRedirect
      ? `${baseUrl}/auth/callback?locale=${locale}&redirect=${encodeURIComponent(safeRedirect)}`
      : `${baseUrl}/auth/callback?locale=${locale}`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: FACEBOOK_OAUTH_PROVIDER,
      options: {
        redirectTo: redirectUrl,
      },
    });

    if (error) {
      console.error('[handleFacebookLoginAction] Supabase OAuth error:', error);
      throw new Error(AUTH_ERROR_MESSAGES.OAUTH_ERROR);
    }

    if (!data.url) {
      throw new Error(AUTH_ERROR_MESSAGES.NO_REDIRECT_URL);
    }

    return formatSuccess(AUTH_SUCCESS_MESSAGES.OAUTH_INITIATED, {
      url: data.url,
    });
  });
}
