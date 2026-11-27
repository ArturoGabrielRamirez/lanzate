/**
 * Proxy Matcher Tests
 *
 * The store session routes live outside the locale: the proxy must not run on
 * them (no intl redirect to /es/..., no subdomain rewrite, no session
 * refresh), and must keep running on everything else. The matcher is turned
 * into a regex the way Next does it (getMiddlewareMatchers) and tested with
 * real paths. Pure: no database, no network.
 */

import { describe, expect, it } from 'bun:test'
import * as pageStaticInfo from 'next/dist/build/analysis/get-page-static-info'

import { config } from '@/proxy'

// Exported at runtime but missing from Next's .d.ts
const getMiddlewareMatchers = (
  pageStaticInfo as unknown as {
    getMiddlewareMatchers: (matcher: unknown, nextConfig: unknown) => { regexp: string }[]
  }
).getMiddlewareMatchers

const [matcher] = getMiddlewareMatchers(config.matcher, {
  i18n: undefined,
  basePath: '',
  skipMiddlewareUrlNormalize: false,
})

const regex = new RegExp(matcher.regexp)

function runsOn(pathname: string): boolean {
  return regex.test(pathname)
}

describe('proxy config.matcher', () => {
  it('converts to a single matcher the way Next does', () => {
    expect(config.matcher).toHaveLength(1)
    expect(matcher.regexp).toContain('auth\\/store-session')
  })

  describe('excluded (the proxy does not run)', () => {
    it.each([
      '/auth/store-session/start',
      '/auth/store-session/issue',
      '/auth/store-session/complete',
      '/auth/store-session',
      '/auth/callback',
      '/auth/confirm',
    ])('%s', (pathname) => {
      expect(runsOn(pathname)).toBe(false)
    })
  })

  describe('included (the proxy still runs)', () => {
    it.each([
      '/es/auth/store-session/start',
      '/es/login',
      '/es/s/test',
      '/auth/otra-cosa',
      '/',
      '/dashboard',
    ])('%s', (pathname) => {
      expect(runsOn(pathname)).toBe(true)
    })
  })

  describe('known and harmless', () => {
    // The exclusion has no trailing delimiter (same as auth/callback, auth/confirm and api), so a
    // path that only STARTS with "auth/store-session" is also left out. No route lives there: it is
    // a plain Next 404 instead of a localized one. The code review of stage 2b judged it harmless.
    it('/auth/store-sessionXYZ is also excluded (documented, not an error)', () => {
      expect(runsOn('/auth/store-sessionXYZ')).toBe(false)
    })
  })
})
