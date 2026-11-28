/**
 * Issue Store Session Service Tests
 *
 * Step 2 of the handoff (spec 4.2). Runs in the root: with a session of the
 * root it asks Supabase for a one-use token and hands it over sealed. Every
 * failure is a redirect (never a 400, never a throw) and a token is never
 * generated when something before it fails. No database and no network.
 */

import { AuthSessionMissingError } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'


type TokenResult = { ok: true; hashedToken: string; userId: string } | { ok: false; reason: 'rate_limited' | 'error' }

const USER_ID = '11111111-1111-1111-1111-111111111111'

const findStoreBySubdomainData = mock(async (_subdomain: string): Promise<unknown> => null)
const guardStoreSessionRateService = mock(async (_scope: string, _key?: string): Promise<'ok' | 'limited'> => 'ok')
const getUserBySupabaseId = mock(async (_id: string): Promise<unknown> => null)
const getLegalContentService = mock(async (_docType: string): Promise<unknown> => ({ version: 2 }))
const generateStoreSessionTokenData = mock(async (_email: string): Promise<TokenResult> => ({ ok: false, reason: 'error' }))
const burnStoreSessionTokenData = mock(async (_token: string, _type?: string): Promise<boolean> => true)
const getUser = mock(async (): Promise<{ data: { user: unknown }; error: unknown }> => ({ data: { user: null }, error: null }))
const createClient = mock(async (): Promise<unknown> => ({ auth: { getUser } }))

mock.module('@/features/stores/data/find-store-by-subdomain.data', () => ({ findStoreBySubdomainData }))
mock.module('@/features/auth/services/guard-store-session-rate.service', () => ({ guardStoreSessionRateService }))
mock.module('@/features/auth/data/getUserBySupabaseId.data', () => ({ getUserBySupabaseId }))
mock.module('@/features/legal/services/get-legal-content.service', () => ({ getLegalContentService }))
mock.module('@/features/auth/data/generate-store-session-token.data', () => ({ generateStoreSessionTokenData }))
mock.module('@/features/auth/data/burn-store-session-token.data', () => ({ burnStoreSessionTokenData }))
mock.module('@/lib/supabase/server', () => ({ createClient }))

const { issueStoreSessionService } = await import('@/features/auth/services/issue-store-session.service')
const { getStoreSessionKeys, hashStoreSessionState, openStoreSessionCode } = await import('@/features/auth/utils/store-session-code')

const APP = 'http://localhost:3000'
const APP_HOST = 'localhost:3000'
const STORE_HOST = 'test.localhost:3000'
const STORE_ORIGIN = 'http://test.localhost:3000'
const SECRET = 'a'.repeat(16) + 'B'.repeat(16) + 'c0ffee'
const NOW = 1_800_000_000_000
const SH = hashStoreSessionState('state-of-the-browser')
const HASHED_TOKEN = 'hashed_token_value_abcdef'

const VISIBLE_STORE = { id: 's1', subdomain: 'test', storefrontEnabled: true, deletedAt: null }
const GOOD_DB_USER = { id: 'db1', isAnonymized: false, termsAcceptedVersion: 2, birthDate: new Date('1990-01-01') }

function baseQuery(overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return { host: STORE_HOST, sh: SH, next: '/es/s/test/checkout', locale: 'es', page: 'login', ...overrides }
}

function run(overrides: { requestHost?: string; query?: Record<string, string | undefined> } = {}) {
  return issueStoreSessionService({
    requestHost: overrides.requestHost ?? APP_HOST,
    query: overrides.query ?? baseQuery(),
    now: NOW,
  })
}

function expectedIssueAddress(extra = ''): string {
  return `${APP}/auth/store-session/issue?host=${encodeURIComponent(STORE_HOST)}&sh=${SH}&next=${encodeURIComponent('/es/s/test/checkout')}&locale=es&page=login${extra}`
}

function openLocation(location: string) {
  const code = new URL(location).searchParams.get('code') as string
  const keys = getStoreSessionKeys()
  if (!keys) throw new Error('keys missing in the test')
  return openStoreSessionCode(code, keys, NOW)
}

let savedApp: string | undefined
let savedSecret: string | undefined
let errorSpy: ReturnType<typeof mock>
const realError = console.error

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  savedSecret = process.env.AUTH_HANDOFF_SECRET
  process.env.NEXT_PUBLIC_APP_URL = APP
  process.env.AUTH_HANDOFF_SECRET = SECRET
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error

  findStoreBySubdomainData.mockReset()
  findStoreBySubdomainData.mockImplementation(async () => VISIBLE_STORE)
  guardStoreSessionRateService.mockReset()
  guardStoreSessionRateService.mockImplementation(async () => 'ok')
  getUserBySupabaseId.mockReset()
  getUserBySupabaseId.mockImplementation(async () => GOOD_DB_USER)
  getLegalContentService.mockReset()
  getLegalContentService.mockImplementation(async () => ({ version: 2 }))
  generateStoreSessionTokenData.mockReset()
  generateStoreSessionTokenData.mockImplementation(async () => ({ ok: true, hashedToken: HASHED_TOKEN, userId: USER_ID }))
  burnStoreSessionTokenData.mockReset()
  burnStoreSessionTokenData.mockImplementation(async () => true)
  getUser.mockReset()
  getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: 'buyer@example.com' } }, error: null }))
  createClient.mockReset()
  createClient.mockImplementation(async () => ({ auth: { getUser } }))
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
  if (savedSecret === undefined) delete process.env.AUTH_HANDOFF_SECRET
  else process.env.AUTH_HANDOFF_SECRET = savedSecret
  console.error = realError
})

describe('issueStoreSessionService - happy path (steps 10 and 12)', () => {
  it('redirects to complete?code= on the store, and the code opens with the right host, sh and uid', async () => {
    const decision = await run()

    expect(decision.setStateCookie).toBeUndefined()
    expect(decision.clearStateCookie).toBeUndefined()
    const url = new URL(decision.location)
    expect(url.origin).toBe(STORE_ORIGIN)
    expect(url.pathname).toBe('/auth/store-session/complete')

    const opened = openLocation(decision.location)
    expect(opened.ok).toBe(true)
    if (!opened.ok) return
    expect(opened.expired).toBe(false)
    expect(opened.payload).toEqual({
      h: STORE_HOST,
      sh: SH,
      th: HASHED_TOKEN,
      uid: USER_ID,
      n: '/es/s/test/checkout',
      l: 'es',
      iat: NOW,
      exp: NOW + 60_000,
    })
  })

  it('the code does not show the token in clear text', async () => {
    const decision = await run()
    expect(decision.location).not.toContain(HASHED_TOKEN)
    expect(decision.location).not.toContain('buyer@example.com')
  })

  it('asks Supabase for the token of the email of the session', async () => {
    await run()
    expect(generateStoreSessionTokenData).toHaveBeenCalledWith('buyer@example.com')
  })

  it('limits per account with sha256(user.id) in hex under the issue scope', async () => {
    await run()
    const { createHash } = await import('node:crypto')
    expect(guardStoreSessionRateService).toHaveBeenCalledTimes(1)
    expect(guardStoreSessionRateService.mock.calls[0]).toEqual(['store-session-issue', createHash('sha256').update(USER_ID).digest('hex')])
  })

  it('normalizes the host of the query (upper case) into the code', async () => {
    const decision = await run({ query: baseQuery({ host: 'TEST.LocalHost:3000' }) })
    const opened = openLocation(decision.location)
    expect(opened.ok && opened.payload.h).toBe(STORE_HOST)
    expect(new URL(decision.location).origin).toBe(STORE_ORIGIN)
  })

  it('replaces an unsafe next by the home of the locale', async () => {
    const decision = await run({ query: baseQuery({ next: '//evil.com', locale: 'en' }) })
    const opened = openLocation(decision.location)
    expect(opened.ok && opened.payload.n).toBe('/en')
    expect(opened.ok && opened.payload.l).toBe('en')
  })

  it('a database user with a pending deletion still goes on', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, deletionRequestedAt: new Date() }))
    const decision = await run()
    expect(new URL(decision.location).pathname).toBe('/auth/store-session/complete')
    expect(new URL(decision.location).searchParams.get('code')).toBeString()
  })
})

describe('issueStoreSessionService - claimed (step 11)', () => {
  it('adds claimed to next', async () => {
    const decision = await run({ query: baseQuery({ claimed: '3' }) })
    const opened = openLocation(decision.location)
    expect(opened.ok && opened.payload.n).toBe('/es/s/test/checkout?claimed=3')
  })

  it('keeps the query next already had', async () => {
    const decision = await run({ query: baseQuery({ next: '/es/s/test/my-orders?tab=open', claimed: '2' }) })
    const opened = openLocation(decision.location)
    expect(opened.ok && opened.payload.n).toBe('/es/s/test/my-orders?tab=open&claimed=2')
  })

  it.each(['0', '1001', 'abc', '1.5'])('an invalid claimed (%p) fails the schema: root home, no token', async (claimed) => {
    const decision = await run({ query: baseQuery({ claimed }) })
    expect(decision.location).toBe(`${APP}/es`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('claimed travels back to issue when the person must log in first', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const decision = await run({ query: baseQuery({ claimed: '4' }) })
    const redirect = new URL(decision.location).searchParams.get('redirect') as string
    expect(new URL(redirect).searchParams.get('claimed')).toBe('4')
  })
})

describe('issueStoreSessionService - outside the root, invalid query, hosts and stores (steps 1 to 4)', () => {
  it.each(['test.localhost:3000', 'evil.com', '', 'localhost:4000'])(
    'running in %p (not the root): root home in the default locale, no 400, nothing else touched',
    async (requestHost) => {
      const decision = await run({ requestHost })
      expect(decision).toEqual({ location: `${APP}/es` })
      expect(createClient).not.toHaveBeenCalled()
      expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['sh badly formed', { sh: 'short' }],
    ['sh missing', { sh: undefined }],
    ['unknown locale', { locale: 'fr' }],
    ['unknown page', { page: 'admin' }],
    ['host missing', { host: undefined }],
    ['next missing', { next: undefined }],
    ['host too long', { host: `${'a'.repeat(300)}.localhost:3000` }],
  ])('invalid query (%s): root home in the default locale, no token', async (_label, override) => {
    const decision = await run({ query: baseQuery(override as Record<string, string | undefined>) })
    expect(decision).toEqual({ location: `${APP}/es` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
    expect(getUser).not.toHaveBeenCalled()
  })

  it.each([
    ['evil.com', 'evil.com'],
    ['the root itself', 'localhost:3000'],
    ['two levels', 'a.b.localhost:3000'],
    ['another port', 'test.localhost:4000'],
    ['a look-alike', 'test.localhost:3000.evil.com'],
    ['a user in the host', 'user@test.localhost:3000'],
    ['a vercel preview', 'tenant---rama.vercel.app'],
  ])('tampered host (%s): root home in the query locale, never to the received host', async (_label, host) => {
    const decision = await run({ query: baseQuery({ host, locale: 'en' }) })
    expect(decision).toEqual({ location: `${APP}/en` })
    expect(decision.location).not.toContain('evil')
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it.each([
    ['does not exist', null],
    ['is closed', { ...VISIBLE_STORE, deletedAt: new Date('2026-01-01') }],
    ['is hidden', { ...VISIBLE_STORE, storefrontEnabled: false }],
  ])('a store that %s: root home, no session read, no token', async (_label, store) => {
    findStoreBySubdomainData.mockImplementation(async () => store)
    const decision = await run()
    expect(decision).toEqual({ location: `${APP}/es` })
    expect(createClient).not.toHaveBeenCalled()
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('findStoreBySubdomainData throws: root home, no throw, no token, log without the message', async () => {
    findStoreBySubdomainData.mockImplementation(async () => {
      throw new Error('db down secret-detail')
    })
    const decision = await run({ query: baseQuery({ locale: 'en' }) })
    expect(decision).toEqual({ location: `${APP}/en` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
    expect(getUser).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalled()
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })
})

describe('issueStoreSessionService - no secret (step 5)', () => {
  it('without AUTH_HANDOFF_SECRET: complete?error=store_session_unavailable, no session read, no token', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable` })
    expect(createClient).not.toHaveBeenCalled()
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('a secret shorter than 32 characters counts as missing', async () => {
    process.env.AUTH_HANDOFF_SECRET = 'a'.repeat(31)
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable`)
  })
})

describe('issueStoreSessionService - session of the root (step 6)', () => {
  it('no user: login with redirect to this same address, absolute, built like start builds it', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const decision = await run()
    expect(decision.location).toStartWith(`${APP}/es/login?redirect=`)
    expect(decision.location).toBe(`${APP}/es/login?redirect=${encodeURIComponent(expectedIssueAddress())}`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('page=signup goes to the signup page of the query locale', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const decision = await run({ query: baseQuery({ page: 'signup', locale: 'en' }) })
    expect(decision.location).toStartWith(`${APP}/en/signup?redirect=`)
  })

  it('AuthSessionMissingError (session revoked by a global sign out): login, not unavailable', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: new AuthSessionMissingError() }))
    const decision = await run()
    expect(decision.location).toBe(`${APP}/es/login?redirect=${encodeURIComponent(expectedIssueAddress())}`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('another error (network, Supabase down): complete?error=store_session_unavailable', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: new Error('fetch failed') }))
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('getUser throws: unavailable', async () => {
    getUser.mockImplementation(async () => {
      throw new Error('boom')
    })
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('the login address points to the root even when the query asks for a hostile next', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const decision = await run({ query: baseQuery({ next: '//evil.com' }) })
    const redirect = new URL(decision.location).searchParams.get('redirect') as string
    expect(new URL(redirect).origin).toBe(APP)
    expect(new URL(redirect).searchParams.get('next')).toBe('/es')
  })
})

describe('issueStoreSessionService - database user and terms (step 7)', () => {
  it('no row for the user: failed, no token', async () => {
    getUserBySupabaseId.mockImplementation(async () => {
      throw new Error('not found')
    })
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_failed` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('an anonymized account: failed, no token', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, isAnonymized: true }))
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_failed`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('looks the database user up by the id of Supabase', async () => {
    await run()
    expect(getUserBySupabaseId).toHaveBeenCalledWith(USER_ID)
  })

  it('terms older than the published version: accept-terms with redirect to this address, absolute', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, termsAcceptedVersion: 1 }))
    const decision = await run()
    expect(decision.location).toBe(`${APP}/es/accept-terms?redirect=${encodeURIComponent(expectedIssueAddress())}`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('no birth date (rule of the panel): accept-terms', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, birthDate: null }))
    const decision = await run()
    expect(decision.location).toStartWith(`${APP}/es/accept-terms?redirect=`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('accepted version equal to the published one and a birth date: goes on', async () => {
    const decision = await run()
    expect(new URL(decision.location).pathname).toBe('/auth/store-session/complete')
  })

  it('reads the published terms', async () => {
    await run()
    expect(getLegalContentService).toHaveBeenCalledWith('TERMS')
  })

  it('no published terms (null): only the birth date decides', async () => {
    getLegalContentService.mockImplementation(async () => null)
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, termsAcceptedVersion: 0 }))
    const decision = await run()
    expect(new URL(decision.location).pathname).toBe('/auth/store-session/complete')
  })

  it('getLegalContentService throws: complete?error=store_session_unavailable and NO token is generated', async () => {
    getLegalContentService.mockImplementation(async () => {
      throw new Error('legal down secret-detail')
    })
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })
})

describe('issueStoreSessionService - rate limit, email and token (steps 8 to 10)', () => {
  it('limit per account passed: unavailable, no token', async () => {
    guardStoreSessionRateService.mockImplementation(async () => 'limited')
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('no email on the account (e.g. Facebook): unavailable, no token', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: undefined } }, error: null }))
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable`)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('an empty email counts as no email', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: '' } }, error: null }))
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable`)
  })

  it('generateLink answered 429: wait', async () => {
    generateStoreSessionTokenData.mockImplementation(async () => ({ ok: false, reason: 'rate_limited' }))
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_wait` })
  })

  it('generateLink failed: unavailable', async () => {
    generateStoreSessionTokenData.mockImplementation(async () => ({ ok: false, reason: 'error' }))
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable` })
  })

  it('the token is of another user: unavailable and the token is burned, no code leaves', async () => {
    generateStoreSessionTokenData.mockImplementation(async () => ({ ok: true, hashedToken: HASHED_TOKEN, userId: 'other-user' }))
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable`)
    expect(decision.location).not.toContain('code=')
    expect(burnStoreSessionTokenData).toHaveBeenCalledTimes(1)
    expect(burnStoreSessionTokenData.mock.calls[0][0]).toBe(HASHED_TOKEN)
  })

  it('happy path never burns the token', async () => {
    await run()
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
  })
})

describe('issueStoreSessionService - exits are absolute and never relative', () => {
  it('the exits to login and accept-terms start with the origin of the app', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const login = await run()
    getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: 'buyer@example.com' } }, error: null }))
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, birthDate: null }))
    const terms = await run()

    expect(login.location).toStartWith(`${APP}/`)
    expect(terms.location).toStartWith(`${APP}/`)
  })

  it('with an https app, they use that origin', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const decision = await issueStoreSessionService({
      requestHost: 'lanzate.app',
      query: { host: 'test.lanzate.app', sh: SH, next: '/es/s/test', locale: 'es', page: 'login' },
      now: NOW,
    })
    expect(decision.location).toStartWith('https://lanzate.app/es/login?redirect=')
    const redirect = new URL(decision.location).searchParams.get('redirect') as string
    expect(new URL(redirect).searchParams.get('host')).toBe('test.lanzate.app')
  })
})

describe('issueStoreSessionService - choose=1 (step 7b, spec 4.2)', () => {
  const choose = (extra: Record<string, string | undefined> = {}) => baseQuery({ choose: '1', ...extra })

  it('with a session: the "Continue as..." screen of the root; no generateLink, no limit, nothing sealed', async () => {
    const decision = await run({ query: choose() })
    const url = new URL(decision.location)
    expect(url.origin).toBe(APP)
    expect(url.pathname).toBe('/es/store-session/continue')
    expect(url.searchParams.get('host')).toBe(STORE_HOST)
    expect(url.searchParams.get('sh')).toBe(SH)
    expect(url.searchParams.get('next')).toBe('/es/s/test/checkout')
    expect(url.searchParams.get('page')).toBe('login')
    expect(url.searchParams.has('choose')).toBe(false)
    expect(url.searchParams.has('code')).toBe(false)
    expect(decision.location).not.toContain('/complete')
    expect(decision.setStateCookie).toBeUndefined()
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
    expect(guardStoreSessionRateService).not.toHaveBeenCalled()
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('claimed travels to the screen', async () => {
    const decision = await run({ query: choose({ claimed: '3' }) })
    expect(new URL(decision.location).searchParams.get('claimed')).toBe('3')
  })

  it('a hostile next is replaced before reaching the screen', async () => {
    const decision = await run({ query: choose({ next: '//evil.com' }) })
    expect(new URL(decision.location).searchParams.get('next')).toBe('/es')
    expect(decision.location).not.toContain('evil')
  })

  it('without a session: login whose redirect is this address WITHOUT choose', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    const decision = await run({ query: choose() })
    expect(decision.location).toBe(`${APP}/es/login?redirect=${encodeURIComponent(expectedIssueAddress())}`)
    const redirect = new URL(decision.location).searchParams.get('redirect') as string
    expect(new URL(redirect).searchParams.has('choose')).toBe(false)
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('old terms: the screen comes first (no accept-terms yet), nothing issued', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, termsAcceptedVersion: 1 }))
    const decision = await run({ query: choose() })
    expect(new URL(decision.location).pathname).toBe('/es/store-session/continue')
    expect(getLegalContentService).not.toHaveBeenCalled()
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('after continuing (issue without choose) old terms go to accept-terms, whose redirect has no choose', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, termsAcceptedVersion: 1 }))
    const decision = await run()
    expect(decision.location).toBe(`${APP}/es/accept-terms?redirect=${encodeURIComponent(expectedIssueAddress())}`)
  })

  it('an anonymized account: failed, no screen', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...GOOD_DB_USER, isAnonymized: true }))
    const decision = await run({ query: choose() })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_failed` })
  })

  it('no row for the user: failed, no screen', async () => {
    getUserBySupabaseId.mockImplementation(async () => {
      throw new Error('not found')
    })
    const decision = await run({ query: choose() })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/auth/store-session/complete?error=store_session_failed` })
  })

  it('without choose: the same exit as today (a code to complete, limit counted)', async () => {
    const decision = await run()
    expect(new URL(decision.location).pathname).toBe('/auth/store-session/complete')
    expect(generateStoreSessionTokenData).toHaveBeenCalledTimes(1)
    expect(guardStoreSessionRateService).toHaveBeenCalledTimes(1)
  })

  it.each(['2', '0', ''])('choose=%p fails the schema: the root home, no screen, no token', async (value) => {
    const decision = await run({ query: choose({ choose: value }) })
    expect(decision).toEqual({ location: `${APP}/es` })
    expect(generateStoreSessionTokenData).not.toHaveBeenCalled()
    expect(getUser).not.toHaveBeenCalled()
  })

  it('choose=1 with a tampered host or a hidden store never gets to the screen', async () => {
    expect(await run({ query: choose({ host: 'evil.com' }) })).toEqual({ location: `${APP}/es` })
    findStoreBySubdomainData.mockImplementation(async () => ({ ...VISIBLE_STORE, storefrontEnabled: false }))
    expect(await run({ query: choose() })).toEqual({ location: `${APP}/es` })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('without the secret choose=1 still ends in unavailable (never the screen)', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const decision = await run({ query: choose() })
    expect(decision.location).toBe(`${STORE_ORIGIN}/auth/store-session/complete?error=store_session_unavailable`)
  })
})
