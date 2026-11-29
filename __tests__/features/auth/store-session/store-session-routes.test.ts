/**
 * Store Session Routes Tests
 *
 * The three GET routes of the handoff (spec 4.1 to 4.3, 4.0.4 and 4.0.8):
 * Location, state cookie attributes, no-store / no-referrer on every answer
 * (also the safe exit), host from the headers (never request.url), host
 * mismatch log without the query, production vs local, and a service that
 * throws. The services run for real over mocked data / Supabase / rate limit;
 * each service is wrapped so a test can make it throw. No database, no network.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { NextRequest } from 'next/server'

type TokenResult = { ok: true; hashedToken: string; userId: string } | { ok: false; reason: 'rate_limited' | 'error' }
type AuthResult = { data: { session: unknown; user: { id: string } | null } | null; error: { code?: string; message: string } | null }

const USER_ID = '11111111-1111-1111-1111-111111111111'
const HASHED_TOKEN = 'hashed_token_value_abcdef'

const findStoreBySubdomainData = mock(async (_subdomain: string): Promise<unknown> => null)
const guardStoreSessionRateService = mock(async (_scope: string, _key?: string): Promise<'ok' | 'limited'> => 'ok')
const getUserBySupabaseId = mock(async (_id: string): Promise<unknown> => null)
const getLegalContentService = mock(async (_docType: string): Promise<unknown> => ({ version: 2 }))
const generateStoreSessionTokenData = mock(async (_email: string): Promise<TokenResult> => ({ ok: false, reason: 'error' }))
const burnStoreSessionTokenData = mock(async (_token: string, _type?: string): Promise<boolean> => true)
const getUser = mock(async (): Promise<{ data: { user: unknown }; error: unknown }> => ({ data: { user: null }, error: null }))
const signOut = mock(async (_options?: { scope: string }): Promise<{ error: unknown }> => ({ error: null }))
const verifyOtp = mock(async (_args: { type: string; token_hash: string }): Promise<AuthResult> => ({ data: null, error: { message: 'not set' } }))
const createClient = mock(async (): Promise<unknown> => ({ auth: { getUser, signOut, verifyOtp } }))

mock.module('@/features/stores/data/find-store-by-subdomain.data', () => ({ findStoreBySubdomainData }))
mock.module('@/features/auth/services/guard-store-session-rate.service', () => ({ guardStoreSessionRateService }))
mock.module('@/features/auth/data/getUserBySupabaseId.data', () => ({ getUserBySupabaseId }))
mock.module('@/features/legal/services/get-legal-content.service', () => ({ getLegalContentService }))
mock.module('@/features/auth/data/generate-store-session-token.data', () => ({ generateStoreSessionTokenData }))
mock.module('@/features/auth/data/burn-store-session-token.data', () => ({ burnStoreSessionTokenData }))
mock.module('@/lib/supabase/server', () => ({ createClient }))

// The three services: the real ones, wrapped so a test can swap the behavior
const realStart = (await import('@/features/auth/services/start-store-session.service')).startStoreSessionService
const realIssue = (await import('@/features/auth/services/issue-store-session.service')).issueStoreSessionService
const realComplete = (await import('@/features/auth/services/complete-store-session.service')).completeStoreSessionService

let failStart = false
let failIssue = false
let failComplete = false

function boom(): never {
  throw new Error('boom with secret-in-message')
}

const startStoreSessionService = mock(async (input: Parameters<typeof realStart>[0]) => (failStart ? boom() : realStart(input)))
const issueStoreSessionService = mock(async (input: Parameters<typeof realIssue>[0]) => (failIssue ? boom() : realIssue(input)))
const completeStoreSessionService = mock(async (input: Parameters<typeof realComplete>[0]) => (failComplete ? boom() : realComplete(input)))

mock.module('@/features/auth/services/start-store-session.service', () => ({ startStoreSessionService }))
mock.module('@/features/auth/services/issue-store-session.service', () => ({ issueStoreSessionService }))
mock.module('@/features/auth/services/complete-store-session.service', () => ({ completeStoreSessionService }))

const { GET: startGET } = await import('@/app/auth/store-session/start/route')
const { GET: issueGET } = await import('@/app/auth/store-session/issue/route')
const { GET: completeGET } = await import('@/app/auth/store-session/complete/route')
const { getStoreSessionKeys, hashStoreSessionState, sealStoreSessionCode } = await import('@/features/auth/utils/store-session-code')

const APP = 'http://localhost:3000'
const STORE_ORIGIN = 'http://test.localhost:3000'
const STORE_HOST = 'test.localhost:3000'
const SECRET = 'a'.repeat(16) + 'B'.repeat(16) + 'c0ffee'
const STATE = 'the-state-of-this-browser'
const VISIBLE_STORE = { id: 's1', subdomain: 'test', storefrontEnabled: true, deletedAt: null }
const GOOD_DB_USER = { id: 'db1', isAnonymized: false, termsAcceptedVersion: 2, birthDate: new Date('1990-01-01') }

const START_PATH = '/auth/store-session/start'
const ISSUE_PATH = '/auth/store-session/issue'
const COMPLETE_PATH = '/auth/store-session/complete'

function req(url: string, headers: Record<string, string>): NextRequest {
  return new NextRequest(url, { headers })
}

function setCookies(response: Response): string[] {
  return response.headers.getSetCookie()
}

function findCookie(response: Response, name: string): string | undefined {
  return setCookies(response).find((c) => c.startsWith(`${name}=`))
}

function attrs(setCookie: string): string[] {
  return setCookie.split(';').map((part) => part.trim())
}

function hasAttr(setCookie: string, name: string): boolean {
  return attrs(setCookie).some((part) => part.toLowerCase() === name.toLowerCase())
}

function attrValue(setCookie: string, name: string): string | undefined {
  const found = attrs(setCookie).find((part) => part.toLowerCase().startsWith(`${name.toLowerCase()}=`))
  return found?.slice(name.length + 1)
}

function expectSafeHeaders(response: Response): void {
  expect(response.headers.get('cache-control')).toBe('no-store')
  expect(response.headers.get('referrer-policy')).toBe('no-referrer')
}

function validCode(overrides: { host?: string; state?: string; exp?: number; iat?: number } = {}): string {
  const keys = getStoreSessionKeys()
  if (!keys) throw new Error('keys missing in the test')
  const now = Date.now()
  return sealStoreSessionCode(
    {
      h: overrides.host ?? STORE_HOST,
      sh: hashStoreSessionState(overrides.state ?? STATE),
      th: HASHED_TOKEN,
      uid: USER_ID,
      n: '/es/s/test/checkout',
      l: 'es',
      iat: overrides.iat ?? now - 1_000,
      exp: overrides.exp ?? now + 59_000,
    },
    keys,
  )
}

const saved: Record<string, string | undefined> = {}
const ENV_KEYS = ['NEXT_PUBLIC_APP_URL', 'AUTH_HANDOFF_SECRET']
let errorSpy: ReturnType<typeof mock>
let warnSpy: ReturnType<typeof mock>
const realError = console.error
const realWarn = console.warn

function loggedText(): string {
  return [...errorSpy.mock.calls, ...warnSpy.mock.calls].map((call) => call.map(String).join(' ')).join('\n')
}

beforeEach(() => {
  for (const key of ENV_KEYS) saved[key] = process.env[key]
  process.env.NEXT_PUBLIC_APP_URL = APP
  process.env.AUTH_HANDOFF_SECRET = SECRET
  errorSpy = mock(() => {})
  warnSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error
  console.warn = warnSpy as unknown as typeof console.warn
  failStart = false
  failIssue = false
  failComplete = false

  for (const fn of [findStoreBySubdomainData, guardStoreSessionRateService, getUserBySupabaseId, getLegalContentService,
    generateStoreSessionTokenData, burnStoreSessionTokenData, getUser, signOut, verifyOtp, createClient,
    startStoreSessionService, issueStoreSessionService, completeStoreSessionService]) fn.mockClear()
  findStoreBySubdomainData.mockImplementation(async () => VISIBLE_STORE)
  guardStoreSessionRateService.mockImplementation(async () => 'ok')
  getUserBySupabaseId.mockImplementation(async () => GOOD_DB_USER)
  getLegalContentService.mockImplementation(async () => ({ version: 2 }))
  generateStoreSessionTokenData.mockImplementation(async () => ({ ok: true, hashedToken: HASHED_TOKEN, userId: USER_ID }))
  burnStoreSessionTokenData.mockImplementation(async () => true)
  getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
  signOut.mockImplementation(async () => ({ error: null }))
  verifyOtp.mockImplementation(async () => ({ data: { session: { access_token: 'x' }, user: { id: USER_ID } }, error: null }))
  createClient.mockImplementation(async () => ({ auth: { getUser, signOut, verifyOtp } }))
})

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key]
    else process.env[key] = saved[key]
  }
  console.error = realError
  console.warn = realWarn
})

describe('start route', () => {
  it('local store: redirects to issue in the root with the store host, sets the state cookie with the right attributes', async () => {
    const response = await startGET(req(`${APP}${START_PATH}?next=/es/s/test&locale=es`, { host: STORE_HOST }))

    expect(response.status).toBe(307)
    const location = new URL(response.headers.get('location') as string)
    expect(location.origin).toBe(APP)
    expect(location.pathname).toBe(ISSUE_PATH)
    expect(location.searchParams.get('host')).toBe(STORE_HOST)

    const cookies = setCookies(response)
    expect(cookies).toHaveLength(1)
    const cookie = cookies[0]
    expect(cookie.startsWith('lz-store-session-state=')).toBe(true)
    expect(hasAttr(cookie, 'HttpOnly')).toBe(true)
    expect(attrValue(cookie, 'SameSite')?.toLowerCase()).toBe('lax')
    expect(attrValue(cookie, 'Path')).toBe('/')
    expect(attrValue(cookie, 'Max-Age')).toBe('1800')
    expect(hasAttr(cookie, 'Secure')).toBe(false)
    expect(attrValue(cookie, 'Domain')).toBeUndefined()
    expectSafeHeaders(response)

    // The cookie value is the state whose hash goes to issue
    const value = cookie.split(';')[0].split('=')[1]
    expect(location.searchParams.get('sh')).toBe(hashStoreSessionState(decodeURIComponent(value)))
  })

  it('request.url with the app host and Host of a store behaves as the store (never the link of today)', async () => {
    const response = await startGET(req(`${APP}${START_PATH}?next=/es/s/test&locale=es`, { host: STORE_HOST }))
    const location = new URL(response.headers.get('location') as string)
    expect(location.pathname).toBe(ISSUE_PATH)
    expect(startStoreSessionService.mock.calls[0][0].requestHost).toBe(STORE_HOST)
    expect(startStoreSessionService.mock.calls[0][0].requestOrigin).toBe(STORE_ORIGIN)
  })

  it('reads the logout mark by the name of the origin and passes it to the service (http: plain name)', async () => {
    const response = await startGET(
      req(`${APP}${START_PATH}?next=/es/s/test&locale=es`, { host: STORE_HOST, cookie: 'lz-store-logout=1' }),
    )
    expect(startStoreSessionService.mock.calls[0][0].logoutMark).toBe(true)
    expect(new URL(response.headers.get('location') as string).searchParams.get('choose')).toBe('1')
    // start does not delete the mark: only the state cookie is set
    expect(findCookie(response, 'lz-store-logout')).toBeUndefined()
    expect(setCookies(response)).toHaveLength(1)
  })

  it('without the cookie, or with another value, logoutMark is false and there is no choose', async () => {
    for (const cookie of [undefined, 'lz-store-logout=0', 'lz-store-logout=', 'lz-store-logout=yes', '__Host-lz-store-logout=1']) {
      startStoreSessionService.mockClear()
      const headers: Record<string, string> = { host: STORE_HOST }
      if (cookie) headers.cookie = cookie
      const response = await startGET(req(`${APP}${START_PATH}?next=/es/s/test&locale=es`, headers))
      expect(startStoreSessionService.mock.calls[0][0].logoutMark).toBe(false)
      expect(new URL(response.headers.get('location') as string).searchParams.has('choose')).toBe(false)
    }
  })

  it('production over https: reads __Host-lz-store-logout and ignores the plain name', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const headers = { host: 'internal-host:8080', 'x-forwarded-host': 'test.lanzate.app', 'x-forwarded-proto': 'https' }
    const url = `http://internal-host:8080${START_PATH}?next=/es/s/test&locale=es`

    await startGET(req(url, { ...headers, cookie: '__Host-lz-store-logout=1' }))
    expect(startStoreSessionService.mock.calls[0][0].logoutMark).toBe(true)

    await startGET(req(url, { ...headers, cookie: 'lz-store-logout=1' }))
    expect(startStoreSessionService.mock.calls[1][0].logoutMark).toBe(false)
  })

  it('on the app host: absolute Location (the link of today) and it does not throw', async () => {
    const response = await startGET(req(`${APP}${START_PATH}?next=/es&locale=es`, { host: 'localhost:3000' }))

    expect(response.status).toBe(307)
    const location = response.headers.get('location') as string
    expect(location.startsWith('http://localhost:3000/')).toBe(true)
    expect(new URL(location).pathname).toBe('/es/login')
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('production over https: cookie __Host- with Secure, redirect to the root issue even if request.url is another host', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const response = await startGET(
      req(`http://internal-host:8080${START_PATH}?next=/es/s/test&locale=es`, {
        host: 'internal-host:8080',
        'x-forwarded-host': 'test.lanzate.app',
        'x-forwarded-proto': 'https',
      }),
    )

    const location = new URL(response.headers.get('location') as string)
    expect(location.origin).toBe('https://lanzate.app')
    expect(location.searchParams.get('host')).toBe('test.lanzate.app')
    const cookie = setCookies(response)[0]
    expect(cookie.startsWith('__Host-lz-store-session-state=')).toBe(true)
    expect(hasAttr(cookie, 'Secure')).toBe(true)
    expect(hasAttr(cookie, 'HttpOnly')).toBe(true)
    expect(attrValue(cookie, 'Path')).toBe('/')
    expect(attrValue(cookie, 'Domain')).toBeUndefined()
    expectSafeHeaders(response)
  })

  it('logs "host mismatch" with only the two hosts when request.url and the headers disagree (no query in the log)', async () => {
    await startGET(req(`${APP}${START_PATH}?next=/es/s/test&locale=es&secretparam=topsecret`, { host: STORE_HOST }))
    const text = loggedText()
    expect(text).toContain('[store-session] host mismatch url=localhost:3000 header=test.localhost:3000')
    expect(text).not.toContain('next=')
    expect(text).not.toContain('topsecret')
    expect(text).not.toContain('secretparam')
    expect(text).not.toContain(SECRET)
  })

  it('does not log a mismatch when request.url and the headers agree', async () => {
    await startGET(req(`${STORE_ORIGIN}${START_PATH}?next=/es/s/test&locale=es`, { host: STORE_HOST }))
    expect(loggedText()).not.toContain('host mismatch')
  })

  it('a service that throws: store host goes to the store home with store_session_failed; no cookies; fixed log', async () => {
    failStart = true
    const response = await startGET(req(`${APP}${START_PATH}?next=/es`, { host: STORE_HOST }))

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
    expect(errorSpy.mock.calls.some((call) => call[0] === '[store-session] start failed')).toBe(true)
    expect(loggedText()).not.toContain('secret-in-message')
  })

  it('a service that throws on the app host: the root home, no cookies', async () => {
    failStart = true
    const response = await startGET(req(`${APP}${START_PATH}?next=/es`, { host: 'localhost:3000' }))
    expect(response.headers.get('location')).toBe(`${APP}/es`)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('without AUTH_HANDOFF_SECRET: the link of today, no new cookie but the deletion of the logout mark, no error', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const response = await startGET(req(`${APP}${START_PATH}?next=/es/s/test&locale=es`, { host: STORE_HOST }))
    expect(response.status).toBe(307)
    expect(new URL(response.headers.get('location') as string).pathname).toBe('/es/login')
    // S3: `complete` never runs here, so `start` deletes the mark (same attributes as when it is written)
    const cookies = setCookies(response)
    expect(cookies).toHaveLength(1)
    const mark = findCookie(response, 'lz-store-logout') as string
    expect(mark).toBeString()
    expect(attrValue(mark, 'Max-Age')).toBe('0')
    expect(new Date(attrValue(mark, 'Expires') as string).getTime()).toBeLessThan(Date.now())
    expect(hasAttr(mark, 'HttpOnly')).toBe(true)
    expect(attrValue(mark, 'SameSite')?.toLowerCase()).toBe('lax')
    expect(attrValue(mark, 'Path')).toBe('/')
    expect(hasAttr(mark, 'Secure')).toBe(false)
    expect(attrValue(mark, 'Domain')).toBeUndefined()
    expect(findCookie(response, 'lz-store-session-state')).toBeUndefined()
    expectSafeHeaders(response)
  })

  it('without AUTH_HANDOFF_SECRET and with the mark: the same single deletion, the link has no choose', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const response = await startGET(
      req(`${APP}${START_PATH}?next=/es/s/test&locale=es`, { host: STORE_HOST, cookie: 'lz-store-logout=1' }),
    )
    expect(new URL(response.headers.get('location') as string).searchParams.has('choose')).toBe(false)
    expect(setCookies(response)).toHaveLength(1)
    expect(attrValue(findCookie(response, 'lz-store-logout') as string, 'Max-Age')).toBe('0')
  })

  it('production over https without the secret: deletes __Host-lz-store-logout with Secure', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    delete process.env.AUTH_HANDOFF_SECRET
    const response = await startGET(
      req(`http://internal-host:8080${START_PATH}?next=/es/s/test&locale=es`, {
        host: 'internal-host:8080',
        'x-forwarded-host': 'test.lanzate.app',
        'x-forwarded-proto': 'https',
      }),
    )
    const mark = findCookie(response, '__Host-lz-store-logout') as string
    expect(mark).toBeString()
    expect(hasAttr(mark, 'Secure')).toBe(true)
    expect(attrValue(mark, 'Max-Age')).toBe('0')
    expect(new Date(attrValue(mark, 'Expires') as string).getTime()).toBeLessThan(Date.now())
    expect(setCookies(response)).toHaveLength(1)
  })
})

describe('issue route', () => {
  const query = (extra = '') =>
    `host=${encodeURIComponent(STORE_HOST)}&sh=${hashStoreSessionState(STATE)}&next=${encodeURIComponent('/es/s/test/checkout')}&locale=es&page=login${extra}`

  it('with a session: redirects to complete in the store with a sealed code; never a cookie', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: 'a@b.com' } }, error: null }))
    const response = await issueGET(req(`${APP}${ISSUE_PATH}?${query()}`, { host: 'localhost:3000' }))

    expect(response.status).toBe(307)
    const location = new URL(response.headers.get('location') as string)
    expect(location.origin).toBe(STORE_ORIGIN)
    expect(location.pathname).toBe(COMPLETE_PATH)
    expect(location.searchParams.get('code')).toBeString()
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('without a session: redirect to the login of the root, safe headers, no cookie', async () => {
    const response = await issueGET(req(`${APP}${ISSUE_PATH}?${query()}`, { host: 'localhost:3000' }))
    const location = new URL(response.headers.get('location') as string)
    expect(location.origin).toBe(APP)
    expect(location.pathname).toBe('/es/login')
    expect(location.searchParams.get('redirect')).toContain(ISSUE_PATH)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('without the secret: complete?error=store_session_unavailable in the store', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const response = await issueGET(req(`${APP}${ISSUE_PATH}?${query()}`, { host: 'localhost:3000' }))
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}${COMPLETE_PATH}?error=store_session_unavailable`)
    expectSafeHeaders(response)
  })

  it('invalid query: the root home, never 400', async () => {
    const response = await issueGET(req(`${APP}${ISSUE_PATH}?host=evil.com`, { host: 'localhost:3000' }))
    expect(response.status).toBe(307)
    expect(response.headers.get('location')?.startsWith(`${APP}/`)).toBe(true)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('called on a store host (not the root): the root home', async () => {
    const response = await issueGET(req(`${APP}${ISSUE_PATH}?${query()}`, { host: STORE_HOST }))
    expect(response.headers.get('location')).toBe(`${APP}/es`)
    expectSafeHeaders(response)
  })

  it('logs "host mismatch" without the query', async () => {
    await issueGET(req(`http://other.example:9000${ISSUE_PATH}?${query()}`, { host: 'localhost:3000' }))
    const text = loggedText()
    expect(text).toContain('[store-session] host mismatch url=other.example:9000 header=localhost:3000')
    expect(text).not.toContain('sh=')
    expect(text).not.toContain(hashStoreSessionState(STATE))
  })

  it('a service that throws: the root home even if the host is a store (rootOnly), no cookies, fixed log', async () => {
    failIssue = true
    const response = await issueGET(req(`${APP}${ISSUE_PATH}?${query()}`, { host: STORE_HOST }))
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${APP}/es`)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
    expect(errorSpy.mock.calls.some((call) => call[0] === '[store-session] issue failed')).toBe(true)
  })
})

describe('complete route', () => {
  it('success: redirects back to the store and deletes the state cookie with the same attributes (Max-Age=0)', async () => {
    const response = await completeGET(
      req(`${APP}${COMPLETE_PATH}?code=${encodeURIComponent(validCode())}`, {
        host: STORE_HOST,
        cookie: `lz-store-session-state=${STATE}`,
      }),
    )

    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es/s/test/checkout`)
    expect(verifyOtp).toHaveBeenCalledTimes(1)
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()

    // Two Set-Cookie (state and logout mark), found by name and not by position
    expect(setCookies(response)).toHaveLength(2)
    for (const name of ['lz-store-session-state', 'lz-store-logout']) {
      const cookie = findCookie(response, name) as string
      expect(cookie).toBeDefined()
      expect(cookie.startsWith(`${name}=;`)).toBe(true)
      expect(attrValue(cookie, 'Max-Age')).toBe('0')
      expect(hasAttr(cookie, 'HttpOnly')).toBe(true)
      expect(attrValue(cookie, 'SameSite')?.toLowerCase()).toBe('lax')
      expect(attrValue(cookie, 'Path')).toBe('/')
      expect(hasAttr(cookie, 'Secure')).toBe(false)
      expect(attrValue(cookie, 'Domain')).toBeUndefined()
    }
    expectSafeHeaders(response)
  })

  it('does not burn for host_mismatch when request.url has the app host and Host is the store', async () => {
    const response = await completeGET(
      req(`${APP}${COMPLETE_PATH}?code=${encodeURIComponent(validCode())}`, {
        host: STORE_HOST,
        cookie: `lz-store-session-state=${STATE}`,
      }),
    )
    expect(loggedText()).not.toContain('complete: host_mismatch')
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
    expect(response.headers.get('location')?.startsWith(STORE_ORIGIN)).toBe(true)
  })

  it('production over https: __Host- cookie read and deleted with Secure; redirects to https://test.lanzate.app', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const response = await completeGET(
      req(`http://internal-host:8080${COMPLETE_PATH}?code=${encodeURIComponent(validCode({ host: 'test.lanzate.app' }))}`, {
        host: 'internal-host:8080',
        'x-forwarded-host': 'test.lanzate.app',
        'x-forwarded-proto': 'https',
        cookie: `__Host-lz-store-session-state=${STATE}`,
      }),
    )

    expect(response.headers.get('location')).toBe('https://test.lanzate.app/es/s/test/checkout')
    for (const name of ['__Host-lz-store-session-state', '__Host-lz-store-logout']) {
      const cookie = findCookie(response, name) as string
      expect(cookie).toBeDefined()
      expect(cookie.startsWith(`${name}=;`)).toBe(true)
      expect(attrValue(cookie, 'Max-Age')).toBe('0')
      expect(hasAttr(cookie, 'Secure')).toBe(true)
      expect(hasAttr(cookie, 'HttpOnly')).toBe(true)
      expect(attrValue(cookie, 'Path')).toBe('/')
      expect(attrValue(cookie, 'Domain')).toBeUndefined()
    }
    expectSafeHeaders(response)
  })

  it('production over https with the plain-named cookie: it is not the state (the prefixed name is the only one read)', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const response = await completeGET(
      req(`https://test.lanzate.app${COMPLETE_PATH}?code=${encodeURIComponent(validCode({ host: 'test.lanzate.app' }))}`, {
        host: 'test.lanzate.app',
        'x-forwarded-proto': 'https',
        cookie: `lz-store-session-state=${STATE}`,
      }),
    )
    expect(response.headers.get('location')).toBe('https://test.lanzate.app/es?auth_notice=store_session_failed')
    expect(verifyOtp).not.toHaveBeenCalled()
    expect(setCookies(response)).toHaveLength(0)
  })

  it('over http (local) the plain cookie name is read, the prefixed one is not', async () => {
    const response = await completeGET(
      req(`${STORE_ORIGIN}${COMPLETE_PATH}?code=${encodeURIComponent(validCode())}`, {
        host: STORE_HOST,
        cookie: `__Host-lz-store-session-state=${STATE}`,
      }),
    )
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(verifyOtp).not.toHaveBeenCalled()
  })

  it('a state cookie that does not match: burns the token, goes to the store home, does NOT delete the cookie', async () => {
    const response = await completeGET(
      req(`${STORE_ORIGIN}${COMPLETE_PATH}?code=${encodeURIComponent(validCode())}`, {
        host: STORE_HOST,
        cookie: 'lz-store-session-state=another-state',
      }),
    )
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(burnStoreSessionTokenData).toHaveBeenCalledTimes(1)
    expect(verifyOtp).not.toHaveBeenCalled()
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('without the state cookie: no Set-Cookie either', async () => {
    const response = await completeGET(
      req(`${STORE_ORIGIN}${COMPLETE_PATH}?code=${encodeURIComponent(validCode())}`, { host: STORE_HOST }),
    )
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('?error= from issue: the notice in the store home and the cookie is left alone', async () => {
    const response = await completeGET(
      req(`${STORE_ORIGIN}${COMPLETE_PATH}?error=store_session_unavailable`, {
        host: STORE_HOST,
        cookie: `lz-store-session-state=${STATE}`,
      }),
    )
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_unavailable`)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })

  it('expired code: the expired notice and the cookie is deleted (decision of the service), never set and deleted together', async () => {
    const now = Date.now()
    const response = await completeGET(
      req(`${STORE_ORIGIN}${COMPLETE_PATH}?code=${encodeURIComponent(validCode({ iat: now - 120_000, exp: now - 60_000 }))}`, {
        host: STORE_HOST,
        cookie: `lz-store-session-state=${STATE}`,
      }),
    )
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_expired`)
    const cookies = setCookies(response)
    expect(cookies).toHaveLength(1)
    expect(attrValue(cookies[0], 'Max-Age')).toBe('0')
    expect(burnStoreSessionTokenData).toHaveBeenCalledTimes(1)
  })

  it('invalid query (no code): home with store_session_failed, never 400', async () => {
    const response = await completeGET(req(`${STORE_ORIGIN}${COMPLETE_PATH}`, { host: STORE_HOST }))
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expectSafeHeaders(response)
  })

  it('logs "host mismatch" without the query or the code', async () => {
    const code = validCode()
    await completeGET(req(`${APP}${COMPLETE_PATH}?code=${encodeURIComponent(code)}`, { host: STORE_HOST, cookie: `lz-store-session-state=${STATE}` }))
    const text = loggedText()
    expect(text).toContain('[store-session] host mismatch url=localhost:3000 header=test.localhost:3000')
    expect(text).not.toContain(code)
    expect(text).not.toContain('code=')
    expect(text).not.toContain(HASHED_TOKEN)
    expect(text).not.toContain(STATE)
  })

  it('a service that throws: store home with store_session_failed, no cookies (set or delete), fixed log', async () => {
    failComplete = true
    const response = await completeGET(
      req(`${STORE_ORIGIN}${COMPLETE_PATH}?code=abc`, { host: STORE_HOST, cookie: `lz-store-session-state=${STATE}` }),
    )
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
    expect(errorSpy.mock.calls.some((call) => call[0] === '[store-session] complete failed')).toBe(true)
  })

  it('a service that throws on the app host: the root home', async () => {
    failComplete = true
    const response = await completeGET(req(`${APP}${COMPLETE_PATH}?code=abc`, { host: 'localhost:3000' }))
    expect(response.headers.get('location')).toBe(`${APP}/es`)
    expect(setCookies(response)).toHaveLength(0)
    expectSafeHeaders(response)
  })
})
