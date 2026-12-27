/**
 * buildCallbackLoginUrl: the login address the OAuth callback sends people to
 * when the flow is cancelled or fails. It writes info/error/message in that
 * order and, last, the checked `redirect`. Pure function.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test'

import { buildCallbackLoginUrl } from '@/features/auth/utils/build-callback-login-url'

const ORIGIN = 'https://lanzate.app'
const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL

// The full-address rule reads the app URL from the environment at call time
beforeAll(() => {
  process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
})
afterAll(() => {
  if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl
})

describe('buildCallbackLoginUrl', () => {
  it('writes info, error, message and redirect in that order', () => {
    const url = buildCallbackLoginUrl(ORIGIN, 'es', { message: 'm', error: 'e', info: 'i' }, '/dashboard')
    expect(url.search).toBe('?info=i&error=e&message=m&redirect=%2Fdashboard')
  })

  it('writes only the params that are present', () => {
    expect(buildCallbackLoginUrl(ORIGIN, 'es', { info: 'oauth_cancelled' }, null).search).toBe('?info=oauth_cancelled')
    expect(buildCallbackLoginUrl(ORIGIN, 'es', { error: 'x', message: 'y' }, null).search).toBe('?error=x&message=y')
    expect(buildCallbackLoginUrl(ORIGIN, 'es', {}, null).search).toBe('')
    expect(buildCallbackLoginUrl(ORIGIN, 'es', {}, '/profile').search).toBe('?redirect=%2Fprofile')
  })

  it('skips empty param values', () => {
    expect(buildCallbackLoginUrl(ORIGIN, 'es', { info: '', error: '', message: '' }, null).search).toBe('')
  })

  it('does not write redirect when it is null or empty', () => {
    expect(buildCallbackLoginUrl(ORIGIN, 'es', { info: 'i' }, null).searchParams.has('redirect')).toBe(false)
    expect(buildCallbackLoginUrl(ORIGIN, 'es', { info: 'i' }, '').searchParams.has('redirect')).toBe(false)
  })

  it.each([
    ['//evil.com', '//evil.com'],
    ['https://evil.com', 'https://evil.com'],
    ['a raw backslash path', '/\\evil.com'],
    ['javascript:', 'javascript:alert(1)'],
    ['a look-alike host', 'https://lanzate.app.evil.com/x'],
  ])('drops an unsafe redirect (%s)', (_label, value) => {
    const url = buildCallbackLoginUrl(ORIGIN, 'es', { info: 'oauth_cancelled' }, value)
    expect(url.searchParams.has('redirect')).toBe(false)
    expect(url.search).toBe('?info=oauth_cancelled')
  })

  it('keeps the full address of a page of the app', () => {
    const target = 'https://mystore.lanzate.app/es/s/mystore/checkout'
    const url = buildCallbackLoginUrl(ORIGIN, 'es', { info: 'oauth_cancelled' }, target)
    expect(url.searchParams.get('redirect')).toBe(target)
  })

  it('keeps a redirect with its own query (& and #) as one encoded value', () => {
    const target = '/s/shop/checkout?a=1&b=2#frag'
    const url = buildCallbackLoginUrl(ORIGIN, 'es', { info: 'i' }, target)
    expect(url.searchParams.get('redirect')).toBe(target)
    expect(url.searchParams.get('b')).toBeNull()
    expect(url.hash).toBe('')
    expect(url.search).toBe(`?info=i&redirect=${encodeURIComponent(target)}`)
  })

  it('puts the locale in the path and uses the origin given', () => {
    expect(buildCallbackLoginUrl(ORIGIN, 'en', {}, null).pathname).toBe('/en/login')
    expect(buildCallbackLoginUrl(ORIGIN, 'es', {}, null).pathname).toBe('/es/login')
    expect(buildCallbackLoginUrl('http://localhost:3000', 'es', {}, null).origin).toBe('http://localhost:3000')
  })
})
