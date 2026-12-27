/**
 * Store Session Next Tests
 *
 * `next` is the path to go back to in the store after the handoff. It comes
 * from a query anyone can write, so it must never become another origin and
 * never end up with a path that starts with `//` once dots are resolved
 * (spec 4.0.5, code review 1 finding 1).
 */

import { describe, expect, it } from 'bun:test'

import { buildStoreRedirect, sanitizeStoreSessionNext } from '@/features/auth/utils/store-session-next'

const ORIGIN = 'https://test.lanzate.app'
const LOCAL_ORIGIN = 'http://test.localhost:3000'

/** Paths whose dots resolve to a path that starts with `//` */
const DOT_SLASH_PATHS = [
  '/..//evil.com',
  '/.//evil.com',
  '/./' + '/evil.com',
  '/%2e%2e//evil.com',
  '/%2E%2E//evil.com',
  '/%2e%2E//evil.com',
  '/%2E%2e//evil.com',
  '/.%2e//evil.com',
  '/%2e.//evil.com',
  '/%2e//evil.com',
  '/%2E//evil.com',
  '/x/..//evil.com',
  '/a/b/../..//evil.com',
  '/../..//evil.com',
  '/./..//./evil.com',
  '/x/..//',
  '/..//',
  '/..//evil.com?x#y',
]

describe('sanitizeStoreSessionNext - rejected', () => {
  it.each([
    ['protocol-relative', '//evil.com'],
    ['protocol-relative with path', '//evil.com/s/shop'],
    ['backslash after slash', '/\\evil.com'],
    ['leading backslashes', '\\\\evil.com'],
    ['absolute https', 'https://evil.com'],
    ['absolute http', 'http://evil.com/x'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['data scheme', 'data:text/html,hi'],
    ['no leading slash', 'es/s/test'],
    ['leading space', ' /es'],
    ['newline', '/a\nb'],
    ['carriage return', '/a\rb'],
    ['tab', '/a\tb'],
    ['NUL', '/a\u0000b'],
    ['DEL', '/a\u007fb'],
    ['empty', ''],
  ])('%s -> null', (_label, raw) => {
    expect(sanitizeStoreSessionNext(raw)).toBeNull()
  })

  it('null and undefined -> null', () => {
    expect(sanitizeStoreSessionNext(null)).toBeNull()
    expect(sanitizeStoreSessionNext(undefined)).toBeNull()
  })

  it('more than 1024 characters -> null; exactly 1024 passes', () => {
    expect(sanitizeStoreSessionNext(`/${'a'.repeat(1024)}`)).toBeNull()
    const ok = `/${'a'.repeat(1023)}`
    expect(ok).toHaveLength(1024)
    expect(sanitizeStoreSessionNext(ok)).toBe(ok)
  })

  it.each(DOT_SLASH_PATHS)('dots that resolve to // -> null: %s', (raw) => {
    expect(sanitizeStoreSessionNext(raw)).toBeNull()
  })
})

describe('sanitizeStoreSessionNext - accepted (stay inside the store)', () => {
  it.each([
    '/',
    '/es',
    '/es/s/test',
    '/es/s/test/checkout?step=2#pay',
    '/es?a=b&c=d',
    '/es/s/test//x',
    '/a/../b',
    '/caf%C3%A9',
    '/%2F%2Fevil.com',
    '/%2f/evil.com',
    '/..%2f/evil.com',
    '/..;//evil.com',
    '/..?//evil.com',
    '/..#//evil.com',
    '/%5cevil.com',
    '/%09//evil.com',
    '/%00',
  ])('%s passes unchanged', (raw) => {
    expect(sanitizeStoreSessionNext(raw)).toBe(raw)
  })

  it('full width slash and dot lookalikes stay as an encoded path', () => {
    for (const raw of ['/／／evil.com', '/．．//x'.replace('//x', '/x')]) {
      const sanitized = sanitizeStoreSessionNext(raw)
      if (sanitized !== null) {
        const redirect = buildStoreRedirect(sanitized, ORIGIN)
        expect(redirect === null || new URL(redirect).origin === ORIGIN).toBe(true)
      }
    }
  })
})

describe('buildStoreRedirect', () => {
  it('builds an absolute address on the store origin, keeping query and hash', () => {
    expect(buildStoreRedirect('/es/s/test/checkout?step=2#pay', ORIGIN)).toBe(`${ORIGIN}/es/s/test/checkout?step=2#pay`)
  })

  it('works with the local http origin', () => {
    expect(buildStoreRedirect('/es', LOCAL_ORIGIN)).toBe(`${LOCAL_ORIGIN}/es`)
  })

  it('keeps // in the middle of a path', () => {
    expect(buildStoreRedirect('/es/s/test//x', ORIGIN)).toBe(`${ORIGIN}/es/s/test//x`)
  })

  it('rejects a result on another origin', () => {
    expect(buildStoreRedirect('https://evil.com/x', ORIGIN)).toBeNull()
    expect(buildStoreRedirect('//evil.com', ORIGIN)).toBeNull()
    expect(buildStoreRedirect('http://test.lanzate.app/x', ORIGIN)).toBeNull()
    expect(buildStoreRedirect('https://test.lanzate.app.evil.com/x', ORIGIN)).toBeNull()
    expect(buildStoreRedirect('https://other.lanzate.app/x', ORIGIN)).toBeNull()
  })

  it('rejects a backslash form that the URL parser reads as another host', () => {
    expect(buildStoreRedirect('/\\evil.com', ORIGIN)).toBeNull()
  })

  it.each(DOT_SLASH_PATHS)('dots that resolve to // -> null: %s', (raw) => {
    expect(buildStoreRedirect(raw, ORIGIN)).toBeNull()
  })

  it('keeps encoded // inside the store', () => {
    for (const raw of ['/%2F%2Fevil.com', '/..%2f/evil.com', '/..;//evil.com']) {
      const result = buildStoreRedirect(raw, ORIGIN)
      expect(result).not.toBeNull()
      expect(new URL(result as string).origin).toBe(ORIGIN)
      expect(new URL(result as string).pathname.startsWith('//')).toBe(false)
    }
  })

  it('moves a trailing // after .. to the query or hash, never the path', () => {
    expect(buildStoreRedirect('/..?//evil.com', ORIGIN)).toBe(`${ORIGIN}/?//evil.com`)
    expect(buildStoreRedirect('/..#//evil.com', ORIGIN)).toBe(`${ORIGIN}/#//evil.com`)
  })

  it('returns null (does not throw) for an invalid origin', () => {
    expect(buildStoreRedirect('/es', 'not an origin')).toBeNull()
    expect(buildStoreRedirect('/es', '')).toBeNull()
  })

  it('every accepted next gives a redirect on the store with no // path (sanitize and build agree)', () => {
    const samples = [...DOT_SLASH_PATHS, '/', '/es', '/es/s/test//x', '/%2F%2Fevil.com', '/..;//evil.com', '/..?//evil.com', '/..#//evil.com', '/a/../b']
    for (const raw of samples) {
      const sanitized = sanitizeStoreSessionNext(raw)
      const built = buildStoreRedirect(raw, ORIGIN)
      // If sanitize accepts it, build must also accept it, on the store origin
      if (sanitized !== null) {
        expect(built).not.toBeNull()
        expect(new URL(built as string).origin).toBe(ORIGIN)
        expect(new URL(built as string).pathname.startsWith('//')).toBe(false)
      }
      // Both reject the same dot-slash family
      if (DOT_SLASH_PATHS.includes(raw)) {
        expect(sanitized).toBeNull()
        expect(built).toBeNull()
      }
    }
  })
})
