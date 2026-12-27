/**
 * hasSupabaseSessionCookie Tests
 *
 * The watcher decides "there is a session" from `document.cookie`: whole `sb-<project>-auth-token`, fragments
 * (`.0`, `.1`), but never an empty value, the `-code-verifier` cookie of an OAuth flow, or unrelated cookies.
 */

import { describe, expect, it } from 'bun:test';

import { hasSupabaseSessionCookie } from '@/features/offline/utils/has-supabase-session-cookie';

describe('hasSupabaseSessionCookie', () => {
  it('a whole auth-token cookie is a session', () => {
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token=base64-eyJhIjoxfQ')).toBe(true);
  });

  it('fragmented cookies (.0, .1, .12) are a session', () => {
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token.0=aaa; sb-abcdef-auth-token.1=bbb')).toBe(true);
    expect(hasSupabaseSessionCookie('theme=dark; sb-abcdef-auth-token.12=zzz')).toBe(true);
  });

  it('finds it among other cookies, with or without spaces around the separator', () => {
    expect(hasSupabaseSessionCookie('a=1;sb-proj-auth-token=x;b=2')).toBe(true);
    expect(hasSupabaseSessionCookie('a=1; sb-proj-auth-token=x; b=2')).toBe(true);
  });

  it('an empty value is not a session', () => {
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token=')).toBe(false);
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token=; other=1')).toBe(false);
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token.0=   ')).toBe(false);
  });

  it('a cookie without "=" is not a session', () => {
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token')).toBe(false);
  });

  it('the code-verifier cookie of an OAuth flow in progress is not a session', () => {
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token-code-verifier=abc')).toBe(false);
  });

  it('other cookies and names that only look alike are not a session', () => {
    expect(hasSupabaseSessionCookie('')).toBe(false);
    expect(hasSupabaseSessionCookie('theme=dark; NEXT_LOCALE=es')).toBe(false);
    expect(hasSupabaseSessionCookie('xsb-abcdef-auth-token=x')).toBe(false);
    expect(hasSupabaseSessionCookie('sb-abcdef-auth-token.x=x')).toBe(false);
    expect(hasSupabaseSessionCookie('sb--auth-token=x')).toBe(false);
  });
});
