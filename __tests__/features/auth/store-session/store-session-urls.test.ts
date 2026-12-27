/**
 * Store Session URLs Tests
 *
 * One builder of the `issue` address shared by `start` and `issue` (so login,
 * signup, terms and claim come back to exactly what `start` built), plus the
 * small helpers for the other exits.
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

import {
  buildRootAuthPageUrl,
  buildRootHomeUrl,
  buildStoreCompleteCodeUrl,
  buildStoreCompleteErrorUrl,
  buildStoreHomeUrl,
  buildStoreSessionContinueUrl,
  buildStoreSessionIssueUrl,
  getStoreSessionAppOrigin,
  toKnownLocale,
} from '@/features/auth/utils/store-session-urls'

let savedApp: string | undefined

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
})

const SH = 'A'.repeat(43)

describe('toKnownLocale', () => {
  it.each([
    ['es', 'es'],
    ['en', 'en'],
    ['fr', 'es'],
    ['ES', 'es'],
    ['', 'es'],
    [undefined, 'es'],
    [null, 'es'],
    ['en-US', 'es'],
  ])('%p -> %p', (raw, expected) => {
    expect(toKnownLocale(raw as string | null | undefined)).toBe(expected)
  })
})

describe('getStoreSessionAppOrigin', () => {
  it('returns the origin of NEXT_PUBLIC_APP_URL without a path or a trailing slash', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app/some/path/'
    expect(getStoreSessionAppOrigin()).toBe('https://lanzate.app')
  })

  it('falls back to the default app url when the variable is missing', () => {
    delete process.env.NEXT_PUBLIC_APP_URL
    expect(getStoreSessionAppOrigin()).toBe('https://lanzate.app')
  })

  it('falls back to the default app url when the variable is not a URL', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'not a url'
    expect(getStoreSessionAppOrigin()).toBe('https://lanzate.app')
  })
})

describe('buildStoreSessionIssueUrl', () => {
  it('builds the address on the root with the params in the fixed order host, sh, next, locale, page', () => {
    const url = buildStoreSessionIssueUrl({ host: 'test.localhost:3000', sh: SH, next: '/es/s/test', locale: 'es', page: 'login' })
    expect(url).toBe(
      `http://localhost:3000/auth/store-session/issue?host=test.localhost%3A3000&sh=${SH}&next=%2Fes%2Fs%2Ftest&locale=es&page=login`,
    )
  })

  it('appends claimed last, only when given', () => {
    const base = { host: 'test.localhost:3000', sh: SH, next: '/p', locale: 'en', page: 'signup' }
    expect(buildStoreSessionIssueUrl(base)).not.toContain('claimed')
    expect(buildStoreSessionIssueUrl({ ...base, claimed: 3 })).toEndWith('&page=signup&claimed=3')
  })

  it('choose=1 only when choose is true, after the other params', () => {
    const base = { host: 'test.localhost:3000', sh: SH, next: '/p', locale: 'es', page: 'login' }
    expect(buildStoreSessionIssueUrl({ ...base, choose: true })).toEndWith('&page=login&choose=1')
    expect(buildStoreSessionIssueUrl({ ...base, claimed: 2, choose: true })).toEndWith('&page=login&claimed=2&choose=1')
    expect(buildStoreSessionIssueUrl({ ...base, choose: false })).not.toContain('choose')
    expect(buildStoreSessionIssueUrl(base)).not.toContain('choose')
  })

  it('encodes a next that has its own query, so it stays one param', () => {
    const url = new URL(
      buildStoreSessionIssueUrl({ host: 'test.localhost:3000', sh: SH, next: '/p?a=1&b=2#x', locale: 'es', page: 'login' }),
    )
    expect(url.searchParams.get('next')).toBe('/p?a=1&b=2#x')
    expect(url.searchParams.get('a')).toBeNull()
  })

  it('always points at the root, whatever the host asks', () => {
    const url = new URL(buildStoreSessionIssueUrl({ host: 'evil.com', sh: SH, next: '/p', locale: 'es', page: 'login' }))
    expect(url.origin).toBe('http://localhost:3000')
  })

  it('is stable: the same input gives the same address', () => {
    const input = { host: 'test.localhost:3000', sh: SH, next: '/p', locale: 'es', page: 'login' }
    expect(buildStoreSessionIssueUrl(input)).toBe(buildStoreSessionIssueUrl({ ...input }))
  })
})

describe('the small builders', () => {
  it('buildRootHomeUrl: {app}/{locale}', () => {
    expect(buildRootHomeUrl('en')).toBe('http://localhost:3000/en')
  })

  it('buildStoreHomeUrl: with and without a notice', () => {
    expect(buildStoreHomeUrl('http://test.localhost:3000', 'es')).toBe('http://test.localhost:3000/es')
    expect(buildStoreHomeUrl('http://test.localhost:3000', 'es', 'store_session_wait')).toBe(
      'http://test.localhost:3000/es?auth_notice=store_session_wait',
    )
  })

  it('buildStoreCompleteErrorUrl', () => {
    expect(buildStoreCompleteErrorUrl('http://test.localhost:3000', 'store_session_failed')).toBe(
      'http://test.localhost:3000/auth/store-session/complete?error=store_session_failed',
    )
  })

  it('buildStoreCompleteCodeUrl encodes the code', () => {
    expect(buildStoreCompleteCodeUrl('http://test.localhost:3000', 'v1.a-b_c=')).toBe(
      'http://test.localhost:3000/auth/store-session/complete?code=v1.a-b_c%3D',
    )
  })
})

describe('buildStoreSessionContinueUrl', () => {
  const base = { host: 'test.localhost:3000', sh: SH, next: '/es/s/test/checkout?a=1&b=2', locale: 'es', page: 'login' }

  it('is a page of the root under the locale, with the params and never choose', () => {
    const url = new URL(buildStoreSessionContinueUrl(base))
    expect(url.origin).toBe('http://localhost:3000')
    expect(url.pathname).toBe('/es/store-session/continue')
    expect(url.searchParams.get('host')).toBe('test.localhost:3000')
    expect(url.searchParams.get('sh')).toBe(SH)
    expect(url.searchParams.get('next')).toBe('/es/s/test/checkout?a=1&b=2')
    expect(url.searchParams.get('page')).toBe('login')
    expect(url.searchParams.has('claimed')).toBe(false)
    expect(url.searchParams.has('choose')).toBe(false)
    expect(url.searchParams.has('locale')).toBe(false)
  })

  it('with claimed it is added; without it, absent', () => {
    expect(new URL(buildStoreSessionContinueUrl({ ...base, claimed: 3 })).searchParams.get('claimed')).toBe('3')
    expect(buildStoreSessionContinueUrl(base)).not.toContain('claimed')
  })

  it('uses the locale of the path (en)', () => {
    expect(new URL(buildStoreSessionContinueUrl({ ...base, locale: 'en' })).pathname).toBe('/en/store-session/continue')
  })

  it('uses the origin of the app (https)', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    expect(buildStoreSessionContinueUrl(base)).toStartWith('https://lanzate.app/es/store-session/continue?')
  })
})

describe('buildRootAuthPageUrl', () => {
  const ISSUE = `http://localhost:3000/auth/store-session/issue?host=test.localhost%3A3000&sh=${SH}&next=%2Fes%2Fs%2Ftest&locale=es&page=login`

  it.each(['login', 'signup', 'accept-terms'])('%s: {app}/{locale}/{page}?redirect=<encoded once>', (page) => {
    const url = buildRootAuthPageUrl({ locale: 'es', page, redirect: ISSUE })
    expect(url).toBe(`http://localhost:3000/es/${page}?redirect=${encodeURIComponent(ISSUE)}`)
    // Encoded exactly once: decoding the param gives back the raw address
    expect(new URL(url).searchParams.get('redirect')).toBe(ISSUE)
  })

  it('does not double-encode and never adds choose', () => {
    const url = buildRootAuthPageUrl({ locale: 'en', page: 'login', redirect: ISSUE })
    // ISSUE already has %3A inside, so its single encoding has %253A; a second pass would give %25253A
    expect(url).toContain('%253A')
    expect(url).not.toContain('%25253A')
    expect(url).toStartWith('http://localhost:3000/en/login?redirect=')
    expect(url.replace(encodeURIComponent(ISSUE), '')).not.toContain('choose')
  })

  it('the redirect of buildStoreSessionIssueUrl travels intact', () => {
    const issue = buildStoreSessionIssueUrl({ host: 'test.localhost:3000', sh: SH, next: '/es/s/test?x=1&y=2', locale: 'es', page: 'login', claimed: 2 })
    const url = buildRootAuthPageUrl({ locale: 'es', page: 'login', redirect: issue })
    expect(new URL(url).searchParams.get('redirect')).toBe(issue)
  })
})
