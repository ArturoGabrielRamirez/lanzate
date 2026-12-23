/**
 * Store Session Response Helpers Tests
 *
 * features/auth/utils/store-session-response.ts: cookie name and Secure by
 * origin, the host mismatch log (hosts only), applying a decision (relative
 * location against the app root, absolute respected, cookie set or cleared,
 * never both) and the safe exit. Pure: no database, no network.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import {
  applyStoreSessionDecision,
  buildStoreSessionFallbackResponse,
  getStoreSessionLogoutMarkCookieName,
  getStoreSessionLogoutMarkCookieOptions,
  getStoreSessionStateCookieName,
  isSecureStoreSessionOrigin,
  logStoreSessionHostMismatch,
} from '@/features/auth/utils/store-session-response'

const APP = 'http://localhost:3000'

let savedApp: string | undefined
let errorSpy: ReturnType<typeof mock>
const realError = console.error

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = APP
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
  console.error = realError
})

describe('isSecureStoreSessionOrigin / getStoreSessionStateCookieName', () => {
  it('https is secure and gets the __Host- name', () => {
    expect(isSecureStoreSessionOrigin('https://test.lanzate.app')).toBe(true)
    expect(getStoreSessionStateCookieName('https://test.lanzate.app')).toBe('__Host-lz-store-session-state')
  })

  it('http (local) is not secure and gets the plain name', () => {
    expect(isSecureStoreSessionOrigin('http://test.localhost:3000')).toBe(false)
    expect(getStoreSessionStateCookieName('http://test.localhost:3000')).toBe('lz-store-session-state')
  })

  it('an empty or odd origin is not secure', () => {
    expect(isSecureStoreSessionOrigin('')).toBe(false)
    expect(isSecureStoreSessionOrigin('null')).toBe(false)
    expect(getStoreSessionStateCookieName('')).toBe('lz-store-session-state')
  })
})

describe('getStoreSessionLogoutMarkCookieName / Options', () => {
  it('https: __Host- name; http, empty or odd origin: plain name', () => {
    expect(getStoreSessionLogoutMarkCookieName('https://test.lanzate.app')).toBe('__Host-lz-store-logout')
    expect(getStoreSessionLogoutMarkCookieName('http://test.localhost:3000')).toBe('lz-store-logout')
    expect(getStoreSessionLogoutMarkCookieName('')).toBe('lz-store-logout')
    expect(getStoreSessionLogoutMarkCookieName('null')).toBe('lz-store-logout')
  })

  it('https: Secure, HttpOnly, Lax, Path=/ and the given maxAge, no domain', () => {
    expect(getStoreSessionLogoutMarkCookieOptions('https://test.lanzate.app', 604800)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 604800,
      secure: true,
    })
  })

  it('http: no Secure; maxAge 0 is kept and Expires goes to the past (delete)', () => {
    expect(getStoreSessionLogoutMarkCookieOptions('http://test.localhost:3000', 0)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      expires: new Date(0),
      secure: false,
    })
  })

  it('a write (maxAge > 0) carries no Expires', () => {
    expect(getStoreSessionLogoutMarkCookieOptions('http://test.localhost:3000', 604800)).not.toHaveProperty('expires')
  })
})

describe('deletions carry an Expires in the past (Next drops Max-Age=0 when it rebuilds the lines)', () => {
  it('clearLogoutMark: Expires=Thu, 01 Jan 1970 next to Max-Age=0', () => {
    const [cookie] = applyStoreSessionDecision({ location: '/es', clearLogoutMark: true }, 'http://test.localhost:3000').headers.getSetCookie()
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT')
    expect(cookie).toContain('Max-Age=0')
  })

  it('clearStateCookie: Expires=Thu, 01 Jan 1970 next to Max-Age=0', () => {
    const [cookie] = applyStoreSessionDecision({ location: '/es', clearStateCookie: true }, 'http://test.localhost:3000').headers.getSetCookie()
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT')
    expect(cookie).toContain('Max-Age=0')
  })

  it('setting the state cookie carries no Expires in the past', () => {
    const [cookie] = applyStoreSessionDecision({ location: '/es', setStateCookie: 'abc' }, 'http://test.localhost:3000').headers.getSetCookie()
    expect(cookie).not.toContain('1970')
  })
})

describe('applyStoreSessionDecision - clearLogoutMark', () => {
  it('over http: deletes the plain-named mark with Max-Age=0 and the same attributes', () => {
    const response = applyStoreSessionDecision({ location: '/es', clearLogoutMark: true }, 'http://test.localhost:3000')
    const cookies = response.headers.getSetCookie()
    expect(cookies).toHaveLength(1)
    expect(cookies[0].startsWith('lz-store-logout=;')).toBe(true)
    expect(cookies[0]).toContain('Max-Age=0')
    expect(cookies[0]).toContain('HttpOnly')
    expect(cookies[0]).toContain('Path=/')
    expect(cookies[0].toLowerCase()).toContain('samesite=lax')
    expect(cookies[0]).not.toContain('Secure')
    expect(cookies[0]).not.toContain('Domain')
  })

  it('over https: deletes the __Host- mark with Secure', () => {
    const response = applyStoreSessionDecision({ location: '/es', clearLogoutMark: true }, 'https://test.lanzate.app')
    const [cookie] = response.headers.getSetCookie()
    expect(cookie.startsWith('__Host-lz-store-logout=;')).toBe(true)
    expect(cookie).toContain('Max-Age=0')
    expect(cookie).toContain('Secure')
  })

  it('without the field (or false) the mark is not touched', () => {
    expect(applyStoreSessionDecision({ location: '/es' }, APP).headers.getSetCookie()).toHaveLength(0)
    expect(applyStoreSessionDecision({ location: '/es', clearLogoutMark: false }, APP).headers.getSetCookie()).toHaveLength(0)
  })

  it('together with clearStateCookie: two Set-Cookie, one per name, independent', () => {
    const response = applyStoreSessionDecision({ location: '/es', clearStateCookie: true, clearLogoutMark: true }, APP)
    const cookies = response.headers.getSetCookie()
    expect(cookies).toHaveLength(2)
    expect(cookies.some((c) => c.startsWith('lz-store-session-state=;'))).toBe(true)
    expect(cookies.some((c) => c.startsWith('lz-store-logout=;'))).toBe(true)
  })
})

describe('logStoreSessionHostMismatch', () => {
  it('logs only the two hosts when the headers disagree with request.url', () => {
    logStoreSessionHostMismatch(
      { host: 'test.localhost:3000', origin: 'http://test.localhost:3000', headerMismatch: true },
      'http://localhost:3000/auth/store-session/complete?code=SECRETCODE&x=1#frag',
    )
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy.mock.calls[0]).toEqual(['[store-session] host mismatch url=localhost:3000 header=test.localhost:3000'])
  })

  it('logs nothing when there is no mismatch', () => {
    logStoreSessionHostMismatch({ host: 'a.com', origin: 'https://a.com', headerMismatch: false }, 'https://a.com/x?y=1')
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('an invalid request URL does not throw and logs an empty url host', () => {
    expect(() =>
      logStoreSessionHostMismatch({ host: 'a.com', origin: 'https://a.com', headerMismatch: true }, 'not a url?code=SECRET'),
    ).not.toThrow()
    expect(errorSpy.mock.calls[0]).toEqual(['[store-session] host mismatch url= header=a.com'])
  })
})

describe('applyStoreSessionDecision', () => {
  it('an absolute location is respected', () => {
    const response = applyStoreSessionDecision({ location: 'http://test.localhost:3000/es' }, 'http://test.localhost:3000')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('http://test.localhost:3000/es')
  })

  it('a relative location resolves against NEXT_PUBLIC_APP_URL, never against the request origin', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const response = applyStoreSessionDecision({ location: '/es/login?redirect=x' }, 'https://test.lanzate.app')
    expect(response.headers.get('location')).toBe('https://lanzate.app/es/login?redirect=x')
  })

  it('always sets no-store and no-referrer', () => {
    const response = applyStoreSessionDecision({ location: '/es' }, APP)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('referrer-policy')).toBe('no-referrer')
  })

  it('no cookie flags: no Set-Cookie', () => {
    const response = applyStoreSessionDecision({ location: '/es' }, APP)
    expect(response.headers.getSetCookie()).toHaveLength(0)
  })

  it('setStateCookie over http: plain name, HttpOnly, Lax, Path=/, Max-Age=1800, no Secure', () => {
    const response = applyStoreSessionDecision({ location: '/es', setStateCookie: 'abc' }, 'http://test.localhost:3000')
    const [cookie] = response.headers.getSetCookie()
    expect(cookie.startsWith('lz-store-session-state=abc')).toBe(true)
    expect(cookie).toContain('HttpOnly')
    expect(cookie.toLowerCase()).toContain('samesite=lax')
    expect(cookie).toContain('Path=/')
    expect(cookie).toContain('Max-Age=1800')
    expect(cookie).not.toContain('Secure')
    expect(cookie).not.toContain('Domain')
  })

  it('setStateCookie over https: __Host- name and Secure', () => {
    const response = applyStoreSessionDecision({ location: '/es', setStateCookie: 'abc' }, 'https://test.lanzate.app')
    const [cookie] = response.headers.getSetCookie()
    expect(cookie.startsWith('__Host-lz-store-session-state=abc')).toBe(true)
    expect(cookie).toContain('Secure')
  })

  it('clearStateCookie: deletes with Max-Age=0 and the same attributes', () => {
    const response = applyStoreSessionDecision({ location: '/es', clearStateCookie: true }, 'https://test.lanzate.app')
    const [cookie] = response.headers.getSetCookie()
    expect(cookie.startsWith('__Host-lz-store-session-state=;')).toBe(true)
    expect(cookie).toContain('Max-Age=0')
    expect(cookie).toContain('Secure')
    expect(cookie).toContain('HttpOnly')
    expect(cookie).toContain('Path=/')
  })

  it('never sets and deletes at once: setStateCookie wins and gives a single Set-Cookie', () => {
    const response = applyStoreSessionDecision(
      { location: '/es', setStateCookie: 'abc', clearStateCookie: true },
      'http://test.localhost:3000',
    )
    const cookies = response.headers.getSetCookie()
    expect(cookies).toHaveLength(1)
    expect(cookies[0]).toContain('Max-Age=1800')
    expect(cookies[0]).not.toContain('Max-Age=0')
  })

  it('an empty setStateCookie is not set and clearStateCookie false does not delete', () => {
    const response = applyStoreSessionDecision({ location: '/es', setStateCookie: '', clearStateCookie: false }, APP)
    expect(response.headers.getSetCookie()).toHaveLength(0)
  })
})

describe('buildStoreSessionFallbackResponse', () => {
  it('a store host: home of the store with store_session_failed', () => {
    const response = buildStoreSessionFallbackResponse('test.localhost:3000')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe('http://test.localhost:3000/es?auth_notice=store_session_failed')
  })

  it('the app host: the root home without a notice', () => {
    expect(buildStoreSessionFallbackResponse('localhost:3000').headers.get('location')).toBe(`${APP}/es`)
  })

  it('an empty or invalid host: the root home', () => {
    expect(buildStoreSessionFallbackResponse('').headers.get('location')).toBe(`${APP}/es`)
    expect(buildStoreSessionFallbackResponse('evil.com').headers.get('location')).toBe(`${APP}/es`)
  })

  it('rootOnly: the root home even for a store host', () => {
    expect(buildStoreSessionFallbackResponse('test.localhost:3000', true).headers.get('location')).toBe(`${APP}/es`)
  })

  it('safe headers and no cookies in every variant', () => {
    for (const response of [
      buildStoreSessionFallbackResponse('test.localhost:3000'),
      buildStoreSessionFallbackResponse('localhost:3000'),
      buildStoreSessionFallbackResponse('test.localhost:3000', true),
    ]) {
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(response.headers.get('referrer-policy')).toBe('no-referrer')
      expect(response.headers.getSetCookie()).toHaveLength(0)
    }
  })
})
