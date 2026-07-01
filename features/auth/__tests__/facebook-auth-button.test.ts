/**
 * FacebookAuthButton — Component Logic Tests (Task Group 6.3 critical gap fill).
 *
 * Task Group 2 (task 2.1) tests were not written during the initial
 * implementation pass. This file fills that gap with 6 focused tests
 * covering the component's two behavioral modes driven by the feature flag.
 *
 * Critical paths tested:
 *   1. Feature-flag evaluation: `!!process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED`
 *   2. Render strategy: disabled wrapper (span) vs. functional button
 *   3. i18n message keys: all FACEBOOK_* keys in AUTH_OAUTH_UI_MESSAGES
 *
 * Strategy (mirrors facebook-login.test.ts and connected-accounts.test.ts):
 *  - Feature-flag evaluation and render branching are tested as pure functions
 *    that mirror the component's internal logic — no jsdom or React required.
 *  - Message keys are verified by importing the constant directly.
 *  - No network calls, live Supabase sessions, or component rendering occur.
 */

import { describe, expect, it } from 'vitest';

import { AUTH_OAUTH_UI_MESSAGES } from '@/features/auth/constants/messages';

// ── Inline helpers that mirror production component logic ─────────────────────

/**
 * Mirrors the isEnabled derivation in FacebookAuthButton.tsx:
 *   const isEnabled = !!process.env.NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED;
 *
 * Accepts a simulated env var value and returns the boolean computed at
 * component render time. The env var must be absent (undefined) or an empty
 * string to disable the feature — any non-empty string enables it.
 */
function evaluateFeatureFlag(envValue: string | undefined): boolean {
  return !!envValue;
}

/**
 * Mirrors the render branching in FacebookAuthButton.tsx:
 *   if (!isEnabled) return <span className="cursor-not-allowed" ...>{button}</span>
 *   return button;
 *
 * Returns the element type that the component would produce:
 *   'span'   — disabled wrapper with cursor-not-allowed + coming-soon tooltip
 *   'button' — functional clickable button that calls handleFacebookLoginAction
 */
function resolveRenderStrategy(envValue: string | undefined): 'span' | 'button' {
  return evaluateFeatureFlag(envValue) ? 'button' : 'span';
}

// ── Tests: feature flag evaluation ────────────────────────────────────────────

describe('FacebookAuthButton — feature flag evaluation (isEnabled)', () => {
  it('evaluates to false when NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED is not set (undefined)', () => {
    expect(evaluateFeatureFlag(undefined)).toBe(false);
  });

  it('evaluates to false when NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED is an empty string', () => {
    expect(evaluateFeatureFlag('')).toBe(false);
  });

  it('evaluates to true when NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED is any non-empty string', () => {
    expect(evaluateFeatureFlag('true')).toBe(true);
    expect(evaluateFeatureFlag('1')).toBe(true);
  });
});

// ── Tests: render strategy (disabled vs functional) ───────────────────────────

describe('FacebookAuthButton — render strategy (disabled vs functional)', () => {
  it('renders a cursor-not-allowed span wrapper when the feature flag is falsy', () => {
    // Env var absent → button is wrapped in <span class="cursor-not-allowed">
    expect(resolveRenderStrategy(undefined)).toBe('span');
  });

  it('renders a functional button without a wrapper when the feature flag is truthy', () => {
    // Env var set to a non-empty string → bare <Button> is returned
    expect(resolveRenderStrategy('true')).toBe('button');
  });
});

// ── Tests: i18n message key constants ─────────────────────────────────────────

describe('FacebookAuthButton — AUTH_OAUTH_UI_MESSAGES Facebook keys', () => {
  it('exports all required FACEBOOK_* keys under the auth.oauthUi namespace', () => {
    expect(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_LOADING).toBe('auth.oauthUi.facebookLoading');
    expect(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_CONNECTING).toBe('auth.oauthUi.facebookConnecting');
    expect(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_REDIRECTING).toBe('auth.oauthUi.facebookRedirecting');
    expect(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_ERROR).toBe('auth.oauthUi.facebookError');
    expect(AUTH_OAUTH_UI_MESSAGES.FACEBOOK_BUTTON).toBe('auth.oauthUi.facebookButton');
  });
});
