/**
 * readSupabaseAuthCookieUserId Tests
 *
 * Who was signed in on this device, read from `document.cookie` without validating it: the whole cookie or its
 * fragments (`.0`, `.1`, in numeric order), `base64-` + base64url (with or without padding) or the old plain JSON,
 * URL-encoded or not. Anything unreadable gives `null`, never an exception.
 */

import { describe, expect, it } from 'bun:test';

import { readSupabaseAuthCookieUserId } from '@/features/offline/utils/read-supabase-auth-cookie';

function sessionJson(id: string | null = 'user-1'): string {
  return JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', user: id === null ? {} : { id, email: 'a@b.c' } });
}

function base64Cookie(json: string): string {
  return `base64-${Buffer.from(json, 'utf8').toString('base64url')}`;
}

describe('readSupabaseAuthCookieUserId', () => {
  it('whole cookie with the base64- prefix', () => {
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie(sessionJson())}`)).toBe('user-1');
  });

  it('base64url with "=" padding and with accents in the payload', () => {
    const json = JSON.stringify({ user: { id: 'u-ñ-é', name: 'Ñandú ✓' } });
    const padded = `base64-${Buffer.from(json, 'utf8').toString('base64url')}==`;

    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${padded}`)).toBe('u-ñ-é');
  });

  it('plain JSON (older @supabase/ssr), URL-encoded or not', () => {
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${encodeURIComponent(sessionJson('old-1'))}`)).toBe('old-1');
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${sessionJson('old-2')}`)).toBe('old-2');
  });

  it('URL-encoded base64- value', () => {
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${encodeURIComponent(base64Cookie(sessionJson('enc-1')))}`)).toBe('enc-1');
  });

  it('fragments .0 and .1 are joined in order', () => {
    const value = base64Cookie(sessionJson('frag-1'));
    const half = Math.floor(value.length / 2);

    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token.0=${value.slice(0, half)}; sb-proj-auth-token.1=${value.slice(half)}`)).toBe('frag-1');
  });

  it('fragments out of order in the string are still joined by their number (.2 after .10 is numeric, not text)', () => {
    const value = base64Cookie(JSON.stringify({ user: { id: 'frag-many' }, pad: 'x'.repeat(300) }));
    const size = Math.ceil(value.length / 12);
    const chunks = Array.from({ length: 12 }, (_, index) => value.slice(index * size, (index + 1) * size));
    const cookie = chunks
      .map((chunk, index) => `sb-proj-auth-token.${index}=${chunk}`)
      .reverse()
      .join('; ');

    expect(readSupabaseAuthCookieUserId(cookie)).toBe('frag-many');
  });

  it('the whole cookie wins over fragments', () => {
    const cookie = `sb-proj-auth-token.0=${base64Cookie(sessionJson('frag')).slice(0, 10)}; sb-proj-auth-token=${base64Cookie(sessionJson('whole'))}`;

    expect(readSupabaseAuthCookieUserId(cookie)).toBe('whole');
  });

  it('a missing fragment (corrupt join) gives null', () => {
    const value = base64Cookie(sessionJson('frag-1'));

    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token.1=${value.slice(10)}`)).toBeNull();
  });

  it('no prefix and not JSON: null', () => {
    expect(readSupabaseAuthCookieUserId('sb-proj-auth-token=not-json-at-all')).toBeNull();
  });

  it('corrupt cookies give null and never throw', () => {
    expect(readSupabaseAuthCookieUserId('sb-proj-auth-token=base64-@@@@')).toBeNull();
    expect(readSupabaseAuthCookieUserId('sb-proj-auth-token=base64-')).toBeNull();
    expect(readSupabaseAuthCookieUserId('sb-proj-auth-token=%E0%A4%A')).toBeNull();
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie('{"user":')}`)).toBeNull();
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie('null')}`)).toBeNull();
  });

  it('a session without user.id (or with a non-string id) gives null', () => {
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie(sessionJson(null))}`)).toBeNull();
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie(JSON.stringify({ user: { id: 42 } }))}`)).toBeNull();
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie(JSON.stringify({ user: { id: '' } }))}`)).toBeNull();
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token=${base64Cookie(JSON.stringify({}))}`)).toBeNull();
  });

  it('ignores other cookies, the code-verifier cookie and empty values', () => {
    expect(readSupabaseAuthCookieUserId('')).toBeNull();
    expect(readSupabaseAuthCookieUserId('theme=dark; NEXT_LOCALE=es')).toBeNull();
    expect(readSupabaseAuthCookieUserId(`sb-proj-auth-token-code-verifier=${base64Cookie(sessionJson())}`)).toBeNull();
    expect(readSupabaseAuthCookieUserId('sb-proj-auth-token=')).toBeNull();
    expect(readSupabaseAuthCookieUserId(`xsb-proj-auth-token=${base64Cookie(sessionJson())}`)).toBeNull();
    expect(readSupabaseAuthCookieUserId('sb-proj-auth-token')).toBeNull();
  });

  it('finds it among other cookies', () => {
    expect(readSupabaseAuthCookieUserId(`theme=dark; sb-proj-auth-token=${base64Cookie(sessionJson('mix-1'))}; other=1`)).toBe('mix-1');
  });
});
