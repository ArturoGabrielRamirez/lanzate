/**
 * Build Login Redirect Value Tests
 *
 * The proxy puts this value in `/login?redirect=`. It is the path without the
 * locale plus the page's own query, capped at LOGIN_REDIRECT_MAX_LENGTH, and
 * it must always be accepted by resolveAuthRedirect as a path.
 */

import { describe, expect, it } from 'bun:test'

import { LOGIN_REDIRECT_MAX_LENGTH } from '@/features/auth/constants/routes'
import { buildLoginRedirectValue } from '@/features/auth/utils/build-login-redirect'
import { resolveAuthRedirect } from '@/features/auth/utils/resolve-auth-redirect'

const longPath = (length: number) => `/${'a'.repeat(length - 1)}`

describe('buildLoginRedirectValue', () => {
  it('returns the path alone when there is no query', () => {
    expect(buildLoginRedirectValue('/dashboard', '')).toBe('/dashboard')
  })

  it('keeps the query of the requested page', () => {
    expect(buildLoginRedirectValue('/dashboard/stores', '?tab=2')).toBe('/dashboard/stores?tab=2')
    expect(buildLoginRedirectValue('/dashboard/stores', '?tab=2&message=x')).toBe(
      '/dashboard/stores?tab=2&message=x',
    )
  })

  it('does not add a locale prefix (no /es/es when the form router adds it)', () => {
    const value = buildLoginRedirectValue('/dashboard/stores', '?tab=2') as string
    expect(value.startsWith('/es/')).toBe(false)
    expect(value.startsWith('/en/')).toBe(false)
  })

  it('keeps a percent sign as it came', () => {
    expect(buildLoginRedirectValue('/dashboard', '?q=100%25')).toBe('/dashboard?q=100%25')
    expect(buildLoginRedirectValue('/dashboard', '?q=a%20b')).toBe('/dashboard?q=a%20b')
  })

  it('falls back to the path alone when the query has a raw backslash', () => {
    expect(buildLoginRedirectValue('/dashboard/stores', '?next=a\\b')).toBe('/dashboard/stores')
  })

  it('falls back to the path alone when path + query is over the limit', () => {
    const path = '/dashboard/stores'
    const search = `?q=${'x'.repeat(LOGIN_REDIRECT_MAX_LENGTH)}`
    expect(buildLoginRedirectValue(path, search)).toBe(path)
  })

  it('accepts path + query of exactly the limit', () => {
    const path = '/dashboard'
    const search = `?q=${'x'.repeat(LOGIN_REDIRECT_MAX_LENGTH - path.length - 3)}`
    expect((path + search).length).toBe(LOGIN_REDIRECT_MAX_LENGTH)
    expect(buildLoginRedirectValue(path, search)).toBe(path + search)
  })

  it('returns undefined when the path alone is over the limit', () => {
    expect(buildLoginRedirectValue(longPath(LOGIN_REDIRECT_MAX_LENGTH + 1), '')).toBeUndefined()
    expect(buildLoginRedirectValue(longPath(LOGIN_REDIRECT_MAX_LENGTH + 1), '?a=1')).toBeUndefined()
  })

  it('accepts a path of exactly the limit', () => {
    const path = longPath(LOGIN_REDIRECT_MAX_LENGTH)
    expect(buildLoginRedirectValue(path, '')).toBe(path)
  })

  it('returns undefined for unsafe or empty paths', () => {
    expect(buildLoginRedirectValue('//evil.com', '')).toBeUndefined()
    expect(buildLoginRedirectValue('//evil.com', '?a=1')).toBeUndefined()
    expect(buildLoginRedirectValue('/\\evil.com', '')).toBeUndefined()
    expect(buildLoginRedirectValue('', '')).toBeUndefined()
  })

  it('always produces a value that resolveAuthRedirect reads as a path', () => {
    const cases: Array<[string, string]> = [
      ['/dashboard', ''],
      ['/dashboard/stores', '?tab=2&message=x'],
      ['/dashboard', '?q=100%25'],
      ['/dashboard/stores', '?next=a\\b'],
    ]
    for (const [path, search] of cases) {
      const value = buildLoginRedirectValue(path, search)
      expect(resolveAuthRedirect(value)).toEqual({ kind: 'path', value: value as string })
    }
  })
})
