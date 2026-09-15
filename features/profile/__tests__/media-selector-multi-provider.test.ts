/**
 * MediaSelectorDialog — Multi-Provider OAuth Avatars Tests (Task Group 3).
 *
 * Tests the core logic for multi-provider avatar support without requiring
 * React rendering, a live Supabase session, or a DOM environment.
 *
 * Strategy (mirrors the existing avatar-banner-media-selector.test.ts style):
 *  - The group-visibility guard (`oauthAvatars?.length`) is tested as a pure
 *    boolean expression — exactly how the JSX conditional is evaluated.
 *  - The provider-label derivation is extracted into a small helper and
 *    tested directly.
 *  - The identity-to-oauthAvatars mapping logic mirrors the implementation
 *    inside `profile-header-visual.tsx` handleEditAvatar.
 */

import { describe, expect, it } from 'vitest';

// ── Type mirrors ──────────────────────────────────────────────────────────────

type OAuthProvider = 'google' | 'facebook';

interface OAuthAvatar {
  provider: OAuthProvider;
  url: string;
}

/** Mirrors the subset of Supabase UserIdentity fields used in handleEditAvatar. */
interface PartialIdentity {
  provider: string;
  identity_data?: Record<string, unknown> | null;
}

// ── Inline helpers that mirror production logic ───────────────────────────────

/**
 * Mirrors the group-visibility guard in media-selector-dialog.tsx.
 * Returns true when the OAuth group should be rendered.
 */
function shouldShowOAuthGroup(oauthAvatars: OAuthAvatar[] | undefined): boolean {
  return Boolean(oauthAvatars?.length);
}

/**
 * Mirrors the provider label derivation in media-selector-dialog.tsx.
 * Capitalises the first letter of the provider string ("google" → "Google").
 */
function providerLabel(provider: OAuthProvider): string {
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

/**
 * Mirrors the identity-mapping logic in profile-header-visual.tsx handleEditAvatar:
 *  1. Filter identities to only 'google' and 'facebook' providers.
 *  2. Map each to { provider, url: identity_data?.avatar_url }.
 *  3. Skip entries where url is falsy.
 */
function mapIdentitiesToOAuthAvatars(identities: PartialIdentity[]): OAuthAvatar[] {
  return identities
    .filter(
      (identity): identity is PartialIdentity & { provider: OAuthProvider } =>
        identity.provider === 'google' || identity.provider === 'facebook',
    )
    .map((identity) => ({
      provider: identity.provider,
      url: (identity.identity_data?.['avatar_url'] as string | undefined) ?? '',
    }))
    .filter((entry) => Boolean(entry.url));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('MediaSelectorDialog — OAuth group visibility guard', () => {
  it('renders the OAuth group when oauthAvatars contains a Google entry', () => {
    const oauthAvatars: OAuthAvatar[] = [
      { provider: 'google', url: 'https://lh3.googleusercontent.com/a/google-photo' },
    ];

    expect(shouldShowOAuthGroup(oauthAvatars)).toBe(true);
  });

  it('renders both groups when oauthAvatars contains Google and Facebook entries', () => {
    const oauthAvatars: OAuthAvatar[] = [
      { provider: 'google', url: 'https://lh3.googleusercontent.com/a/google-photo' },
      { provider: 'facebook', url: 'https://graph.facebook.com/123456/picture?type=large' },
    ];

    // Both entries must be present for both tiles and labels to render
    expect(shouldShowOAuthGroup(oauthAvatars)).toBe(true);
    expect(oauthAvatars).toHaveLength(2);

    const labels = oauthAvatars.map((a) => providerLabel(a.provider));
    expect(labels).toContain('Google');
    expect(labels).toContain('Facebook');
  });

  it('does not render the OAuth group when oauthAvatars is undefined', () => {
    expect(shouldShowOAuthGroup(undefined)).toBe(false);
  });

  it('does not render the OAuth group when oauthAvatars is an empty array', () => {
    expect(shouldShowOAuthGroup([])).toBe(false);
  });
});

describe('MediaSelectorDialog — provider label derivation', () => {
  it('derives "Google" label from provider "google"', () => {
    expect(providerLabel('google')).toBe('Google');
  });

  it('derives "Facebook" label from provider "facebook"', () => {
    expect(providerLabel('facebook')).toBe('Facebook');
  });
});

describe('ProfileHeaderVisual — identity to oauthAvatars mapping', () => {
  it('maps a Google identity to { provider: "google", url } skipping email identities', () => {
    const identities: PartialIdentity[] = [
      { provider: 'email', identity_data: {} },
      {
        provider: 'google',
        identity_data: { avatar_url: 'https://lh3.googleusercontent.com/a/google-photo' },
      },
    ];

    const result = mapIdentitiesToOAuthAvatars(identities);

    expect(result).toHaveLength(1);
    expect(result[0].provider).toBe('google');
    expect(result[0].url).toBe('https://lh3.googleusercontent.com/a/google-photo');
  });

  it('maps both Google and Facebook identities when both are present', () => {
    const identities: PartialIdentity[] = [
      {
        provider: 'google',
        identity_data: { avatar_url: 'https://lh3.googleusercontent.com/a/google-photo' },
      },
      {
        provider: 'facebook',
        identity_data: { avatar_url: 'https://graph.facebook.com/123456/picture?type=large' },
      },
    ];

    const result = mapIdentitiesToOAuthAvatars(identities);

    expect(result).toHaveLength(2);
    const providers = result.map((r) => r.provider);
    expect(providers).toContain('google');
    expect(providers).toContain('facebook');
  });

  it('skips identities whose avatar_url is absent or empty', () => {
    const identities: PartialIdentity[] = [
      { provider: 'google', identity_data: { avatar_url: '' } },
      { provider: 'facebook', identity_data: null },
    ];

    const result = mapIdentitiesToOAuthAvatars(identities);

    expect(result).toHaveLength(0);
  });
});
