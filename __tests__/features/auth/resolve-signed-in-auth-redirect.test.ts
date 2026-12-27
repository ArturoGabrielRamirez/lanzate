/**
 * Resolve Signed-In Auth Redirect Tests
 *
 * resolveSignedInAuthRedirect decides where the proxy sends a visitor who
 * already has a session and opened /login or /signup with `?redirect=`.
 * It reuses resolveAuthRedirect (no open redirect) and drops any target that
 * is itself an auth route (raw, decoded, any case, with or without locale),
 * because following it would loop. null means "fall back to /dashboard".
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { resolveSignedInAuthRedirect } from '@/features/auth/utils/resolve-signed-in-auth-redirect';

const APP_URL = 'https://lanzate.app';
const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

// The "full address" rule reads NEXT_PUBLIC_APP_URL when called; .env has localhost
beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = APP_URL;
});

afterEach(() => {
  if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
});

describe('resolveSignedInAuthRedirect - accepted targets', () => {
  it('splits a path into pathname, search and hash', () => {
    expect(resolveSignedInAuthRedirect('/dashboard/stores?tab=2#top')).toEqual({
      kind: 'path',
      pathname: '/dashboard/stores',
      search: '?tab=2',
      hash: '#top',
    });
  });

  it('accepts a plain path without query or hash', () => {
    expect(resolveSignedInAuthRedirect('/profile')).toEqual({
      kind: 'path',
      pathname: '/profile',
      search: '',
      hash: '',
    });
  });

  it('keeps "/" as a path (the proxy avoids the double slash)', () => {
    expect(resolveSignedInAuthRedirect('/')).toEqual({ kind: 'path', pathname: '/', search: '', hash: '' });
  });

  it('keeps the full address of the app', () => {
    expect(resolveSignedInAuthRedirect('https://lanzate.app/es/dashboard')).toEqual({
      kind: 'url',
      value: 'https://lanzate.app/es/dashboard',
    });
  });

  it('keeps the full address of a store', () => {
    expect(resolveSignedInAuthRedirect('https://tienda.lanzate.app/es/s/tienda/checkout?x=1')).toEqual({
      kind: 'url',
      value: 'https://tienda.lanzate.app/es/s/tienda/checkout?x=1',
    });
  });

  it('accepts a path that only contains "login" as a segment further down', () => {
    expect(resolveSignedInAuthRedirect('/dashboard/login-history')?.kind).toBe('path');
    expect(resolveSignedInAuthRedirect('/profile?next=/login')?.kind).toBe('path');
  });
});

describe('resolveSignedInAuthRedirect - auth routes are dropped (loop)', () => {
  const dropped = [
    '/login',
    '/signup',
    '/LOGIN',
    '/es/login',
    '/es/Login',
    '/ES/LOGIN',
    '/login/',
    '/login;x',
    '/login?redirect=/login',
    '/login#x',
    '/%6Cogin',
    '/%6cogin',
    '/a/../login',
    '/es/%6Cogin',
    '/en/signup',
  ];

  for (const raw of dropped) {
    it(`returns null for ${raw}`, () => {
      expect(resolveSignedInAuthRedirect(raw)).toBeNull();
    });
  }

  it('returns null for the full address of the app pointing at /en/login', () => {
    expect(resolveSignedInAuthRedirect('https://lanzate.app/en/login')).toBeNull();
  });

  it('returns null for a store address whose path is /es/login', () => {
    expect(resolveSignedInAuthRedirect('https://tienda.lanzate.app/es/login')).toBeNull();
  });
});

describe('resolveSignedInAuthRedirect - unsafe or empty input', () => {
  const rejected = ['//evil.com', '//evil.com/login', 'https://evil.com', 'https://lanzate.app.evil.com/x', 'javascript:alert(1)', '\\', '/\\evil.com', '/a\nb', ''];

  for (const raw of rejected) {
    it(`returns null for ${JSON.stringify(raw)}`, () => {
      expect(resolveSignedInAuthRedirect(raw)).toBeNull();
    });
  }

  it('returns null for null and undefined', () => {
    expect(resolveSignedInAuthRedirect(null)).toBeNull();
    expect(resolveSignedInAuthRedirect(undefined)).toBeNull();
  });

  it('does not throw on an undecodable percent sequence (checks the raw form only)', () => {
    expect(resolveSignedInAuthRedirect('/dashboard/%ZZ')?.kind).toBe('path');
    expect(resolveSignedInAuthRedirect('/login/%ZZ')).toBeNull();
  });
});
