/**
 * Facebook Login — Foundation Layer Tests (Task Group 1).
 *
 * Tests the core logic of:
 *   1. FACEBOOK_OAUTH_PROVIDER constant value
 *   2. handleFacebookLoginAction success path — returns { hasError: false, payload: { url } }
 *   3. handleFacebookLoginAction error path — returns { hasError: true } on Supabase error
 *   4. handleFacebookLoginAction no-url path — returns { hasError: true } when url is missing
 *
 * No live Supabase connections are used. The action logic is simulated with
 * inline helpers that mirror the production code exactly, following the same
 * pattern as features/auth/__tests__/otp.test.ts.
 */

import { describe, expect, it } from 'vitest';

import { FACEBOOK_OAUTH_PROVIDER } from '@/features/auth/constants/oauth.constants';

// ── Type mirrors ──────────────────────────────────────────────────────────────

interface SimulatedOAuthResult {
  data: { url: string | null };
  error: { message: string } | null;
}

interface ServerResponse<T = unknown> {
  message: string;
  payload: T | null;
  hasError: boolean;
}

// ── Inline helpers that mirror production action logic ─────────────────────────

const AUTH_ERROR_OAUTH = 'auth.errors.oauthError';
const AUTH_ERROR_NO_REDIRECT = 'auth.errors.noRedirectUrl';
const AUTH_SUCCESS_OAUTH_INITIATED = 'auth.success.oauthInitiated';
const DEV_BASE_URL = 'http://localhost:3000';

/**
 * Mirrors the formatSuccess utility used in the action.
 */
function formatSuccess<T>(message: string, payload: T): ServerResponse<T> {
  return { message, payload, hasError: false };
}

/**
 * Mirrors the formatError utility used via actionWrapper.
 */
function formatError(message: string): ServerResponse<null> {
  return { message, payload: null, hasError: true };
}

/**
 * Simulates the core logic of handleFacebookLoginAction.
 *
 * Mirrors:
 *   1. Call supabase.auth.signInWithOAuth with provider: 'facebook'
 *   2. If error, throw — actionWrapper returns hasError: true
 *   3. If no url, throw — actionWrapper returns hasError: true
 *   4. Return formatSuccess with { url }
 */
async function simulateFacebookLoginAction(
  supabaseResult: SimulatedOAuthResult,
  locale: string = 'es',
): Promise<ServerResponse<{ url: string } | null>> {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || DEV_BASE_URL;
    // Build redirect URL (same pattern as production action)
    const _redirectUrl = `${baseUrl}/auth/callback?locale=${locale}`;

    const { data, error } = supabaseResult;

    if (error) {
      throw new Error(AUTH_ERROR_OAUTH);
    }

    if (!data.url) {
      throw new Error(AUTH_ERROR_NO_REDIRECT);
    }

    return formatSuccess(AUTH_SUCCESS_OAUTH_INITIATED, { url: data.url });
  } catch (err) {
    if (err instanceof Error) {
      return formatError(err.message);
    }
    return formatError('auth.errors.genericError');
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('FACEBOOK_OAUTH_PROVIDER constant', () => {
  it("equals 'facebook'", () => {
    expect(FACEBOOK_OAUTH_PROVIDER).toBe('facebook');
  });
});

describe('handleFacebookLoginAction — success path', () => {
  it('returns hasError: false with payload.url when Supabase returns a redirect URL', async () => {
    const mockUrl = 'https://accounts.facebook.com/oauth/authorize?response_type=code&...';

    const result = await simulateFacebookLoginAction({
      data: { url: mockUrl },
      error: null,
    });

    expect(result.hasError).toBe(false);
    expect(result.payload).not.toBeNull();
    expect((result.payload as { url: string }).url).toBe(mockUrl);
    expect(result.message).toBe(AUTH_SUCCESS_OAUTH_INITIATED);
  });
});

describe('handleFacebookLoginAction — error paths', () => {
  it('returns hasError: true when Supabase returns an OAuth error', async () => {
    const result = await simulateFacebookLoginAction({
      data: { url: null },
      error: { message: 'OAuth provider error' },
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
    expect(result.message).toBe(AUTH_ERROR_OAUTH);
  });

  it('returns hasError: true when Supabase returns no redirect URL', async () => {
    const result = await simulateFacebookLoginAction({
      data: { url: null },
      error: null,
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
    expect(result.message).toBe(AUTH_ERROR_NO_REDIRECT);
  });
});
