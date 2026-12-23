/**
 * Auth Redirect Hop Constants Tests
 *
 * The one-hop cookie breaks a page <-> /login?redirect= loop for a signed-in
 * visitor. Its name and attributes are a contract with the proxy (set and
 * clear must use the same path/sameSite/httpOnly) and `secure` must follow
 * NODE_ENV at call time, not at import time.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import {
  AUTH_REDIRECT_HOP_COOKIE,
  AUTH_REDIRECT_HOP_MAX_AGE_SECONDS,
  getAuthRedirectHopCookieOptions,
} from '@/features/auth/constants/auth-redirect-hop.constants';

const env = process.env as Record<string, string | undefined>;
const originalNodeEnv = env.NODE_ENV;

afterEach(() => {
  if (originalNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = originalNodeEnv;
});

describe('auth redirect hop cookie constants', () => {
  it('has the agreed name and a 30 second lifetime', () => {
    expect(AUTH_REDIRECT_HOP_COOKIE).toBe('lz-auth-redirect-hop');
    expect(AUTH_REDIRECT_HOP_MAX_AGE_SECONDS).toBe(30);
  });
});

describe('getAuthRedirectHopCookieOptions', () => {
  it('returns httpOnly, lax, path / and maxAge 30', () => {
    env.NODE_ENV = 'test';
    const options = getAuthRedirectHopCookieOptions();
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe('lax');
    expect(options.path).toBe('/');
    expect(options.maxAge).toBe(30);
  });

  it('is not secure with NODE_ENV=test', () => {
    env.NODE_ENV = 'test';
    expect(getAuthRedirectHopCookieOptions().secure).toBe(false);
  });

  it('is not secure in development', () => {
    env.NODE_ENV = 'development';
    expect(getAuthRedirectHopCookieOptions().secure).toBe(false);
  });

  it('is secure with NODE_ENV=production', () => {
    env.NODE_ENV = 'production';
    expect(getAuthRedirectHopCookieOptions().secure).toBe(true);
  });

  it('reads NODE_ENV on every call, not once at import', () => {
    env.NODE_ENV = 'production';
    expect(getAuthRedirectHopCookieOptions().secure).toBe(true);
    env.NODE_ENV = 'test';
    expect(getAuthRedirectHopCookieOptions().secure).toBe(false);
  });

  it('returns a new object each time (callers can spread and override maxAge)', () => {
    const a = getAuthRedirectHopCookieOptions();
    const b = getAuthRedirectHopCookieOptions();
    expect(a).not.toBe(b);
    expect({ ...a, maxAge: 0 }.maxAge).toBe(0);
    expect(getAuthRedirectHopCookieOptions().maxAge).toBe(30);
  });
});
