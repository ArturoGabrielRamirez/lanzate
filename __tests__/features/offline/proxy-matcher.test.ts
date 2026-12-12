/**
 * Proxy matcher Tests (PWA files)
 *
 * The matcher of `proxy.ts` is turned into a regex the way Next does it. The service worker and the
 * manifest must stay out of the proxy (no locale redirect, no auth), and the app routes must keep
 * going through it. Sibling of auth/store-session/proxy-matcher.test.ts, which covers the rest.
 */

import { describe, expect, it } from 'bun:test';
import * as pageStaticInfo from 'next/dist/build/analysis/get-page-static-info';

import { config } from '@/proxy';

const getMiddlewareMatchers = (
  pageStaticInfo as unknown as {
    getMiddlewareMatchers: (matcher: unknown, nextConfig: unknown) => { regexp: string }[]
  }
).getMiddlewareMatchers;

const [matcher] = getMiddlewareMatchers(config.matcher, {
  i18n: undefined,
  basePath: '',
  skipMiddlewareUrlNormalize: false,
});

const regex = new RegExp(matcher.regexp);

describe('proxy config.matcher (PWA files)', () => {
  it.each(['/sw.js', '/manifest.webmanifest'])('%s is excluded', (pathname) => {
    expect(regex.test(pathname)).toBe(false);
  });

  it.each(['/es/dashboard', '/es/login', '/es/s/tienda', '/en/dashboard', '/', '/dashboard'])(
    '%s still goes through the proxy',
    (pathname) => {
      expect(regex.test(pathname)).toBe(true);
    },
  );

  it('the existing exclusions are intact', () => {
    for (const pathname of ['/api/health', '/_next/static/chunk.js', '/favicon.ico', '/auth/callback', '/pwa/icon-192.png']) {
      expect(regex.test(pathname)).toBe(false);
    }
  });

  it('a locale-prefixed copy of the files is not excluded (they live at the root only)', () => {
    expect(regex.test('/es/sw.js')).toBe(true);
    expect(regex.test('/es/manifest.webmanifest')).toBe(true);
  });
});
