/**
 * isAllowedOauthPhotoUrl: https only, no port, no credentials, exact host for
 * the first request, plus redirect-only suffixes when allowRedirectHosts is on.
 */
import { describe, expect, it } from 'bun:test'

import { isAllowedOauthPhotoUrl } from '@/features/profile/utils/is-allowed-oauth-photo-url'

const ok = (u: string, redirect = false) => isAllowedOauthPhotoUrl(new URL(u), { allowRedirectHosts: redirect })

describe('allowed origins', () => {
  for (const host of ['lh3.googleusercontent.com', 'platform-lookaside.fbsbx.com', 'graph.facebook.com']) {
    it(`accepts https://${host}`, () => {
      expect(ok(`https://${host}/x`)).toBe(true)
      expect(ok(`https://${host}/x`, true)).toBe(true)
    })
  }

  it('is case-insensitive and ignores the default port 443', () => {
    expect(ok('https://LH3.GoogleUserContent.com/x')).toBe(true)
    expect(ok('https://lh3.googleusercontent.com:443/x')).toBe(true)
  })

  it('defaults to no redirect hosts when options are omitted', () => {
    expect(isAllowedOauthPhotoUrl(new URL('https://a.fbcdn.net/x'))).toBe(false)
  })
})

describe('rejections', () => {
  const cases: Record<string, string> = {
    http: 'http://lh3.googleusercontent.com/x',
    'explicit port': 'https://lh3.googleusercontent.com:8443/x',
    username: 'https://user@lh3.googleusercontent.com/x',
    'username and password': 'https://u:p@lh3.googleusercontent.com/x',
    'userinfo trick': 'https://lh3.googleusercontent.com@evil.example/x',
    'subdomain trick': 'https://lh3.googleusercontent.com.evil.example/x',
    'trailing dot': 'https://lh3.googleusercontent.com./x',
    'other google host': 'https://lh4.googleusercontent.com/x',
    'other protocol': 'ftp://lh3.googleusercontent.com/x',
    IPv6: 'https://[::1]/x',
    IPv4: 'https://127.0.0.1/x',
  }
  for (const [name, u] of Object.entries(cases)) {
    it(`rejects ${name}`, () => {
      expect(ok(u)).toBe(false)
      expect(ok(u, true)).toBe(false)
    })
  }

  it('rejects redirect-only hosts as the initial src', () => {
    expect(ok('https://scontent-eze1-1.xx.fbcdn.net/x')).toBe(false)
  })
})

describe('redirect hosts', () => {
  it('accepts fbcdn.net and its subdomains only on hops', () => {
    expect(ok('https://fbcdn.net/x', true)).toBe(true)
    expect(ok('https://scontent-eze1-1.xx.fbcdn.net/x', true)).toBe(true)
  })

  const bad = [
    'https://evilfbcdn.net/x',
    'https://fbcdn.net.evil.example/x',
    'https://xfbcdn.net/x',
    'https://scontent.fbcdn.net:8443/x',
    'http://scontent.fbcdn.net/x',
    'https://scontent.fbcdn.net@evil.example/x',
    'https://user:pw@scontent.fbcdn.net/x',
    'https://scontent.fbcdn.net./x',
    'https://evil.example/fbcdn.net',
  ]
  for (const u of bad) {
    it(`rejects ${u}`, () => {
      expect(ok(u, true)).toBe(false)
    })
  }
})
