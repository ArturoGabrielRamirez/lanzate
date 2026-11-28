/**
 * Parse Store Session Issue Redirect Tests
 *
 * Pure rule that decides which store (if any) the login `redirect` comes from:
 * only the exact address of `issue` on the root, with a valid query and a host
 * that has the shape of a store. Everything else is null (login as always).
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

import { parseStoreSessionIssueRedirect } from '@/features/auth/utils/parse-store-session-issue-redirect'
import { buildStoreSessionIssueUrl } from '@/features/auth/utils/store-session-urls'

const SH = 'A'.repeat(43)

let savedApp: string | undefined

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
})

function issueUrl(query: string, origin = 'http://localhost:3000', path = '/auth/store-session/issue'): string {
  return `${origin}${path}?${query}`
}

const GOOD_QUERY = `host=test.localhost%3A3000&sh=${SH}&next=%2Fes%2Fs%2Ftest&locale=es&page=login`

describe('parseStoreSessionIssueRedirect: valid addresses', () => {
  it('local: returns the store of the host', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY))).toEqual({
      subdomain: 'test',
      host: 'test.localhost:3000',
      origin: 'http://test.localhost:3000',
    })
  })

  it('production: the https root and a {sub}.lanzate.app host', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const url = buildStoreSessionIssueUrl({ host: 'lo-de-mauri.lanzate.app', sh: SH, next: '/es', locale: 'es', page: 'login' })
    expect(parseStoreSessionIssueRedirect(url, { rootDomain: 'lanzate.app' })).toEqual({
      subdomain: 'lo-de-mauri',
      host: 'lo-de-mauri.lanzate.app',
      origin: 'https://lo-de-mauri.lanzate.app',
    })
  })

  it('accepts what buildStoreSessionIssueUrl builds (signup page and claimed included)', () => {
    const url = buildStoreSessionIssueUrl({ host: 'test.localhost:3000', sh: SH, next: '/p', locale: 'en', page: 'signup', claimed: 3 })
    expect(parseStoreSessionIssueRedirect(url)?.subdomain).toBe('test')
  })

  it('ignores unknown params (stripUnknown), such as choose', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(`${GOOD_QUERY}&choose=1&foo=bar`))?.subdomain).toBe('test')
  })

  it('a repeated host reads the last one, the same as the issue route does', () => {
    const evilFirst = issueUrl(`host=evil.com&${GOOD_QUERY}`)
    const goodFirst = issueUrl(`${GOOD_QUERY}&host=evil.com`)
    expect(parseStoreSessionIssueRedirect(evilFirst)?.subdomain).toBe('test')
    expect(parseStoreSessionIssueRedirect(goodFirst)).toBeNull()
  })

  it('respects the appUrl option over the environment', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://other.example'
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY), { appUrl: 'http://localhost:3000' })?.subdomain).toBe('test')
  })
})

describe('parseStoreSessionIssueRedirect: not an issue address', () => {
  it.each([
    ['a path', '/dashboard'],
    ['a path with a query', '/es/dashboard?x=1'],
    ['a protocol-relative address', '//evil.com/auth/store-session/issue'],
    ['garbage', 'not a url at all'],
    ['empty string', ''],
    ['javascript scheme', 'javascript:alert(1)'],
  ])('%s -> null', (_name, redirect) => {
    expect(parseStoreSessionIssueRedirect(redirect)).toBeNull()
  })

  it.each([[null], [undefined]])('%p -> null', (redirect) => {
    expect(parseStoreSessionIssueRedirect(redirect)).toBeNull()
  })

  it('another store by route mode ({root}/es/s/test) -> null', () => {
    expect(parseStoreSessionIssueRedirect('http://localhost:3000/es/s/test')).toBeNull()
  })

  it('the complete route instead of issue -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://localhost:3000', '/auth/store-session/complete'))).toBeNull()
  })

  it('the start route instead of issue -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://localhost:3000', '/auth/store-session/start'))).toBeNull()
  })

  it('a longer or trailing-slash path -> null (exact match only)', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://localhost:3000', '/auth/store-session/issue/'))).toBeNull()
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://localhost:3000', '/auth/store-session/issue/x'))).toBeNull()
  })

  it('an origin other than the root -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://evil.com'))).toBeNull()
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://test.localhost:3000'))).toBeNull()
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'https://localhost:3000'))).toBeNull()
    expect(parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY, 'http://localhost:4000'))).toBeNull()
  })
})

describe('parseStoreSessionIssueRedirect: invalid query', () => {
  it('a broken sh -> null (issue would send to the home)', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl('host=test.localhost%3A3000&sh=short&next=%2Fes&locale=es&page=login'))).toBeNull()
  })

  it('a missing sh -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl('host=test.localhost%3A3000&next=%2Fes&locale=es&page=login'))).toBeNull()
  })

  it('a missing next -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(`host=test.localhost%3A3000&sh=${SH}&locale=es&page=login`))).toBeNull()
  })

  it('an unknown locale -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(`host=test.localhost%3A3000&sh=${SH}&next=%2Fes&locale=fr&page=login`))).toBeNull()
  })

  it('an unknown page -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(`host=test.localhost%3A3000&sh=${SH}&next=%2Fes&locale=es&page=admin`))).toBeNull()
  })

  it('an invalid claimed -> null', () => {
    expect(parseStoreSessionIssueRedirect(issueUrl(`${GOOD_QUERY}&claimed=0`))).toBeNull()
    expect(parseStoreSessionIssueRedirect(issueUrl(`${GOOD_QUERY}&claimed=abc`))).toBeNull()
  })

  it('no query at all -> null', () => {
    expect(parseStoreSessionIssueRedirect('http://localhost:3000/auth/store-session/issue')).toBeNull()
  })
})

describe('parseStoreSessionIssueRedirect: host that is not a store', () => {
  const withHost = (host: string) => issueUrl(`host=${encodeURIComponent(host)}&sh=${SH}&next=%2Fes&locale=es&page=login`)

  it.each([
    ['missing host', ''],
    ['www', 'www.localhost:3000'],
    ['two levels', 'a.b.localhost:3000'],
    ['a foreign port', 'test.localhost:4000'],
    ['no port in local', 'test.localhost'],
    ['another domain', 'test.evil.com'],
    ['the root itself', 'localhost:3000'],
    ['the base domain as a subdomain', 'localhost.localhost:3000'],
    ['an invalid character', 'te st.localhost:3000'],
  ])('%s -> null', (_name, host) => {
    expect(parseStoreSessionIssueRedirect(withHost(host))).toBeNull()
  })

  it('production: a port or the www host -> null', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    expect(parseStoreSessionIssueRedirect(withHost('test.lanzate.app:3000'), { rootDomain: 'lanzate.app' })).toBeNull()
    expect(parseStoreSessionIssueRedirect(withHost('www.lanzate.app'), { rootDomain: 'lanzate.app' })).toBeNull()
  })
})

describe('parseStoreSessionIssueRedirect: an invalid appUrl option (code review minor 4)', () => {
  it('does not throw: it should answer null', () => {
    // Pinned as found: new URL(options.appUrl) is outside the try, so this throws today.
    expect(() => parseStoreSessionIssueRedirect(issueUrl(GOOD_QUERY), { appUrl: 'not a url' })).not.toThrow()
  })
})
