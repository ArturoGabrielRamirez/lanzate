/**
 * settings index page (settings reorganization, stage 6a)
 *
 * Bare `/settings` has no screen of its own: `settings/page.tsx` redirects to
 * `/{locale}/stores/{subdomain}/settings/general`. Next's real `redirect()` throws an error whose
 * digest carries the target, so the test reads the digest (same pattern as stale-shifts-home-card.test.tsx).
 */

import { describe, expect, it } from 'bun:test';

async function runPage(subdomain: string, locale: string) {
  const { default: StoreSettingsIndexPage } = await import('@/app/[locale]/(private)/stores/[subdomain]/settings/page');
  try {
    await StoreSettingsIndexPage({ params: Promise.resolve({ subdomain, locale }) } as never);
    return '';
  } catch (error) {
    return String((error as { digest?: unknown }).digest ?? '');
  }
}

describe('settings index page', () => {
  it('redirects to settings/general in Spanish', async () => {
    const digest = await runPage('lo-de-mauri', 'es');
    expect(digest).toContain('NEXT_REDIRECT');
    expect(digest).toContain('/es/stores/lo-de-mauri/settings/general');
  });

  it('keeps the locale and subdomain of the request (en)', async () => {
    const digest = await runPage('otra-tienda', 'en');
    expect(digest).toContain('NEXT_REDIRECT');
    expect(digest).toContain('/en/stores/otra-tienda/settings/general');
  });

  it('is a redirect, not a render: the page never returns an element', async () => {
    expect(await runPage('x', 'es')).not.toBe('');
  });
});
