/**
 * Start Store Session Service Tests
 *
 * Step 1 of the handoff (spec 4.1). Runs in the store: validates the host,
 * the query and the store, and sends the person to `issue` on the root with
 * the hash of a fresh `state`. Every failure is a redirect, never a throw.
 * No database and no network: every outside piece is mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

const findStoreBySubdomainData = mock(async (_subdomain: string): Promise<unknown> => null)
const guardStoreSessionRateService = mock(async (_scope: string, _key?: string): Promise<'ok' | 'limited'> => 'ok')
const getUser = mock(async (): Promise<{ data: { user: unknown }; error: unknown }> => ({ data: { user: null }, error: null }))
const createClient = mock(async (): Promise<unknown> => ({ auth: { getUser } }))

mock.module('@/features/stores/data/find-store-by-subdomain.data', () => ({ findStoreBySubdomainData }))
mock.module('@/features/auth/services/guard-store-session-rate.service', () => ({ guardStoreSessionRateService }))
mock.module('@/lib/supabase/server', () => ({ createClient }))

const { startStoreSessionService } = await import('@/features/auth/services/start-store-session.service')
const { hashStoreSessionState } = await import('@/features/auth/utils/store-session-code')

const APP = 'http://localhost:3000'
const STORE_HOST = 'test.localhost:3000'
const STORE_ORIGIN = 'http://test.localhost:3000'
const SECRET = 'a'.repeat(16) + 'B'.repeat(16) + 'c0ffee'
const NOW = 1_800_000_000_000

const VISIBLE_STORE = { id: 's1', subdomain: 'test', storefrontEnabled: true, deletedAt: null }

function run(overrides: { requestHost?: string; requestOrigin?: string; query?: Record<string, string | undefined>; logoutMark?: boolean } = {}) {
  return startStoreSessionService({
    requestHost: overrides.requestHost ?? STORE_HOST,
    requestOrigin: overrides.requestOrigin ?? STORE_ORIGIN,
    query: overrides.query ?? { next: '/es/s/test/checkout', locale: 'es', page: 'login' },
    now: NOW,
    logoutMark: overrides.logoutMark ?? false,
  })
}

let savedApp: string | undefined
let savedSecret: string | undefined
let errorSpy: ReturnType<typeof mock>
let warnSpy: ReturnType<typeof mock>
const realError = console.error
const realWarn = console.warn

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  savedSecret = process.env.AUTH_HANDOFF_SECRET
  process.env.NEXT_PUBLIC_APP_URL = APP
  process.env.AUTH_HANDOFF_SECRET = SECRET
  errorSpy = mock(() => {})
  warnSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error
  console.warn = warnSpy as unknown as typeof console.warn

  findStoreBySubdomainData.mockReset()
  findStoreBySubdomainData.mockImplementation(async () => VISIBLE_STORE)
  guardStoreSessionRateService.mockReset()
  guardStoreSessionRateService.mockImplementation(async () => 'ok')
  getUser.mockReset()
  getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
  createClient.mockReset()
  createClient.mockImplementation(async () => ({ auth: { getUser } }))
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
  if (savedSecret === undefined) delete process.env.AUTH_HANDOFF_SECRET
  else process.env.AUTH_HANDOFF_SECRET = savedSecret
  console.error = realError
  console.warn = realWarn
})

describe('startStoreSessionService - happy path', () => {
  it('sets the state cookie and sends to issue with the hash of that state and the normalized host', async () => {
    const decision = await run({ requestHost: 'Test.LocalHost:3000' })

    expect(decision.setStateCookie).toBeString()
    expect(decision.setStateCookie).toHaveLength(43)
    expect(decision.clearStateCookie).toBeUndefined()

    const url = new URL(decision.location)
    expect(url.origin).toBe(APP)
    expect(url.pathname).toBe('/auth/store-session/issue')
    expect(url.searchParams.get('host')).toBe(STORE_HOST)
    expect(url.searchParams.get('sh')).toBe(hashStoreSessionState(decision.setStateCookie as string))
    expect(url.searchParams.get('next')).toBe('/es/s/test/checkout')
    expect(url.searchParams.get('locale')).toBe('es')
    expect(url.searchParams.get('page')).toBe('login')
    // The state itself never travels to the root
    expect(decision.location).not.toContain(decision.setStateCookie as string)
  })

  it('keeps page=signup and the English locale', async () => {
    const decision = await run({ query: { next: '/en/s/test', locale: 'en', page: 'signup' } })
    const url = new URL(decision.location)
    expect(url.searchParams.get('page')).toBe('signup')
    expect(url.searchParams.get('locale')).toBe('en')
  })

  it('applies the defaults when locale and page are missing', async () => {
    const decision = await run({ query: { next: '/es/s/test' } })
    const url = new URL(decision.location)
    expect(url.searchParams.get('locale')).toBe('es')
    expect(url.searchParams.get('page')).toBe('login')
  })

  it('creates a different state on every start', async () => {
    const a = await run()
    const b = await run()
    expect(a.setStateCookie).not.toBe(b.setStateCookie)
  })

  it('looks the store up by the subdomain of the host', async () => {
    await run()
    expect(findStoreBySubdomainData).toHaveBeenCalledWith('test')
  })

  it('replaces an unsafe next by the home of the locale', async () => {
    for (const bad of ['//evil.com', 'https://evil.com/x', '/..//evil.com', 'javascript:alert(1)']) {
      const decision = await run({ query: { next: bad, locale: 'en', page: 'login' } })
      expect(new URL(decision.location).searchParams.get('next')).toBe('/en')
    }
  })

  it('replaces a next longer than 1024 characters by the home (schema fails first: failed notice)', async () => {
    const decision = await run({ query: { next: `/${'a'.repeat(1030)}`, locale: 'es', page: 'login' } })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
  })
})

describe('startStoreSessionService - host without the shape of a store (step 1)', () => {
  it.each([
    ['a preview of Vercel', 'tenant---rama.vercel.app', 'https://tenant---rama.vercel.app'],
    ['another domain', 'evil.com', 'https://evil.com'],
    ['the root itself', 'localhost:3000', APP],
    ['a store on another port', 'test.localhost:4000', 'http://test.localhost:4000'],
  ])('falls back to the link of today for %s (no 400, no throw)', async (_label, requestHost, requestOrigin) => {
    const decision = await run({ requestHost, requestOrigin, query: { next: '/es/s/test/checkout', locale: 'es', page: 'login' } })

    expect(decision.setStateCookie).toBeUndefined()
    expect(decision.clearStateCookie).toBeUndefined()
    expect(decision.location).toContain('/es/login?redirect=')
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalled()
  })

  it('builds the absolute legacy link when the host differs from the app', async () => {
    const decision = await run({ requestHost: 'evil.com', requestOrigin: 'https://evil.com', query: { next: '/es/p', locale: 'es', page: 'signup' } })
    expect(decision.location).toBe(`${APP}/es/signup?redirect=${encodeURIComponent('https://evil.com/es/p')}`)
  })

  it('builds a relative legacy link when the host is the app itself (the route resolves it)', async () => {
    const decision = await run({ requestHost: 'localhost:3000', requestOrigin: APP, query: { next: '/es/s/test/checkout', locale: 'es', page: 'login' } })
    expect(decision.location).toBe(`/es/login?redirect=${encodeURIComponent('/s/test/checkout')}`)
  })

  it.each(['null', 'garbage', '', 'javascript:alert(1)'])(
    'does not throw with requestOrigin %p and uses the origin of the app',
    async (requestOrigin) => {
      const decision = await run({ requestHost: 'evil.com', requestOrigin, query: { next: '/p', locale: 'es', page: 'login' } })
      expect(decision.location).toBe(`/es/login?redirect=${encodeURIComponent('/p')}`)
      expect(decision.location).not.toContain('javascript')
      expect(decision.location).not.toContain('garbage')
    },
  )

  it('with an https app origin, the legacy link is absolute to the app origin when the origin is garbage', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    const decision = await run({ requestHost: 'evil.com', requestOrigin: 'null', query: { next: '/p', locale: 'es', page: 'login' } })
    expect(decision.location).toBe(`/es/login?redirect=${encodeURIComponent('/p')}`)
  })

  it('uses defaults for a bad locale or page and a safe next in the legacy link', async () => {
    const decision = await run({ requestHost: 'evil.com', requestOrigin: 'https://evil.com', query: { next: '//evil.com', locale: 'fr', page: 'admin' } })
    expect(decision.location).toBe(`${APP}/es/login?redirect=${encodeURIComponent('https://evil.com/es')}`)
  })
})

describe('startStoreSessionService - invalid query (step 2)', () => {
  it('locale=fr: home of the store in the default locale with the failed notice', async () => {
    const decision = await run({ query: { next: '/es/s/test', locale: 'fr', page: 'login' } })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
  })

  it('page not allowed: same', async () => {
    const decision = await run({ query: { next: '/es/s/test', locale: 'es', page: 'admin' } })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
  })

  it('missing next: same', async () => {
    const decision = await run({ query: { locale: 'es' } })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(decision.setStateCookie).toBeUndefined()
  })

  it('does not touch the rate limit, the database or Supabase', async () => {
    await run({ query: { next: '/p', locale: 'fr' } })
    expect(guardStoreSessionRateService).not.toHaveBeenCalled()
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(createClient).not.toHaveBeenCalled()
  })
})

describe('startStoreSessionService - rate limit (step 4)', () => {
  it('limited: unavailable notice at the home of the store in the locale of the query', async () => {
    guardStoreSessionRateService.mockImplementation(async () => 'limited')
    const decision = await run({ query: { next: '/en/s/test', locale: 'en', page: 'login' } })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/en?auth_notice=store_session_unavailable` })
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
  })

  it('uses the scope of start and no explicit key (it is by IP)', async () => {
    await run()
    expect(guardStoreSessionRateService).toHaveBeenCalledTimes(1)
    expect(guardStoreSessionRateService.mock.calls[0]).toEqual(['store-session-start'])
  })
})

describe('startStoreSessionService - visible store (step 5)', () => {
  it.each([
    ['does not exist', null],
    ['is closed', { ...VISIBLE_STORE, deletedAt: new Date('2026-01-01') }],
    ['is hidden', { ...VISIBLE_STORE, storefrontEnabled: false }],
  ])('a store that %s gives the failed notice and no cookie', async (_label, store) => {
    findStoreBySubdomainData.mockImplementation(async () => store)
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expect(createClient).not.toHaveBeenCalled()
  })

  it('findStoreBySubdomainData throws: unavailable notice at the home of the store, no throw, no cookie', async () => {
    findStoreBySubdomainData.mockImplementation(async () => {
      throw new Error('db down')
    })
    const decision = await run({ query: { next: '/en/s/test', locale: 'en', page: 'login' } })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/en?auth_notice=store_session_unavailable` })
    expect(decision.setStateCookie).toBeUndefined()
    expect(errorSpy).toHaveBeenCalled()
    // The log has fixed text: never the error message
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('db down')
  })
})

describe('startStoreSessionService - the store already has a session (step 6)', () => {
  it('goes straight to next, with no cookie', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: 'u1' } }, error: null }))
    const decision = await run({ query: { next: '/es/s/test/my-orders?x=1', locale: 'es', page: 'login' } })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/my-orders?x=1` })
  })

  it('goes to the home of the locale when next is unsafe', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: 'u1' } }, error: null }))
    const decision = await run({ query: { next: '//evil.com', locale: 'en', page: 'login' } })
    expect(decision.location).toBe(`${STORE_ORIGIN}/en`)
  })

  it('getUser with an error and no user: continues as without a session', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: { message: 'x' } }))
    const decision = await run()
    expect(decision.setStateCookie).toBeString()
  })

  it('getUser throws: continues as without a session', async () => {
    getUser.mockImplementation(async () => {
      throw new Error('boom')
    })
    const decision = await run()
    expect(decision.setStateCookie).toBeString()
  })

  it('createClient throws: continues as without a session', async () => {
    createClient.mockImplementation(async () => {
      throw new Error('missing env')
    })
    const decision = await run()
    expect(decision.setStateCookie).toBeString()
  })
})

describe('startStoreSessionService - no secret (step 7)', () => {
  it('without AUTH_HANDOFF_SECRET: the link of today with the validated origin of the store, no cookie', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const decision = await run({ requestOrigin: 'garbage', query: { next: '/es/s/test/checkout', locale: 'es', page: 'login' } })

    expect(decision.setStateCookie).toBeUndefined()
    expect(decision.location).toBe(`${APP}/es/login?redirect=${encodeURIComponent(`${STORE_ORIGIN}/es/s/test/checkout`)}`)
    expect(errorSpy).toHaveBeenCalled()
  })

  it('a secret shorter than 32 characters counts as missing', async () => {
    process.env.AUTH_HANDOFF_SECRET = 'a'.repeat(31)
    const decision = await run()
    expect(decision.setStateCookie).toBeUndefined()
    expect(decision.location).toContain('/es/login?redirect=')
  })

  it('the exit without secret asks to clear the logout mark (S3: complete never runs), with or without the mark', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    expect((await run({ logoutMark: true })).clearLogoutMark).toBe(true)
    expect((await run({ logoutMark: false })).clearLogoutMark).toBe(true)
  })

  it.each(['null', 'garbage', '', 'javascript:alert(1)'])(
    'without secret and requestOrigin %p: does not throw and never uses that origin',
    async (requestOrigin) => {
      delete process.env.AUTH_HANDOFF_SECRET
      const decision = await run({ requestOrigin, query: { next: '/p', locale: 'es', page: 'login' } })
      expect(decision.location).toStartWith(`${APP}/es/login?redirect=`)
      expect(decision.location).not.toContain('garbage')
      expect(decision.location).not.toContain('javascript')
    },
  )

  it('logs the missing secret only once per process, and never the secret value', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    await run()
    await run()
    const missingLogs = errorSpy.mock.calls.filter((call) => String(call[0]).includes('AUTH_HANDOFF_SECRET missing'))
    expect(missingLogs.length).toBeLessThanOrEqual(1)
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain(SECRET)
  })
})

describe('startStoreSessionService - logout mark (spec 4.3)', () => {
  it('with the mark the address of issue carries choose=1, and the state cookie is still set', async () => {
    const decision = await run({ logoutMark: true })
    const url = new URL(decision.location)
    expect(url.searchParams.get('choose')).toBe('1')
    expect(url.pathname).toBe('/auth/store-session/issue')
    expect(decision.setStateCookie).toBeString()
    expect(url.searchParams.get('sh')).toBe(hashStoreSessionState(decision.setStateCookie as string))
  })

  it('without the mark there is no choose param at all', async () => {
    const decision = await run({ logoutMark: false })
    expect(new URL(decision.location).searchParams.has('choose')).toBe(false)
  })

  it('the store already has a session: straight to next, no choose, no cookie', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: 'u1' } }, error: null }))
    const decision = await run({ logoutMark: true })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/checkout` })
  })

  it('no secret: the link of today, no choose, no cookie', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const decision = await run({ logoutMark: true })
    expect(decision.setStateCookie).toBeUndefined()
    expect(decision.location).not.toContain('choose')
  })

  it.each([
    ['invalid query', { query: { next: '/p', locale: 'fr' } }],
    ['host without the shape of a store', { requestHost: 'evil.com', requestOrigin: 'https://evil.com' }],
  ])('%s: same exit as without the mark', async (_label, extra) => {
    const withMark = await run({ ...extra, logoutMark: true })
    const without = await run({ ...extra, logoutMark: false })
    expect(withMark).toEqual(without)
    expect(withMark.location).not.toContain('choose')
  })

  it('a rate limited or hidden store: same exit as without the mark', async () => {
    guardStoreSessionRateService.mockImplementation(async () => 'limited')
    expect(await run({ logoutMark: true })).toEqual(await run({ logoutMark: false }))
    guardStoreSessionRateService.mockImplementation(async () => 'ok')
    findStoreBySubdomainData.mockImplementation(async () => ({ ...VISIBLE_STORE, storefrontEnabled: false }))
    const decision = await run({ logoutMark: true })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
  })
})

describe('startStoreSessionService - clearLogoutMark only on the exit without secret (S3)', () => {
  it.each([
    ['the happy path (state cookie, on to issue)', async () => run({ logoutMark: true })],
    ['the happy path without the mark', async () => run({ logoutMark: false })],
    ['the store already has a session', async () => {
      getUser.mockImplementation(async () => ({ data: { user: { id: 'u1' } }, error: null }))
      return run({ logoutMark: true })
    }],
    ['an invalid query', async () => run({ query: { next: '/p', locale: 'fr' }, logoutMark: true })],
    ['a host that is not a store', async () => run({ requestHost: 'evil.com', requestOrigin: 'https://evil.com', logoutMark: true })],
    ['a rate limited browser', async () => {
      guardStoreSessionRateService.mockImplementation(async () => 'limited')
      return run({ logoutMark: true })
    }],
    ['a hidden store', async () => {
      findStoreBySubdomainData.mockImplementation(async () => ({ ...VISIBLE_STORE, storefrontEnabled: false }))
      return run({ logoutMark: true })
    }],
  ])('%s: the decision does not carry clearLogoutMark', async (_label, act) => {
    const decision = await act()
    expect('clearLogoutMark' in decision).toBe(false)
  })
})

describe('startStoreSessionService - the one-time notice param stays out of next (step 3)', () => {
  /** The `next` that reaches `issue` for a given incoming `next` */
  async function nextReachingIssue(next: string, locale = 'es') {
    const decision = await run({ query: { next, locale, page: 'login' } })
    return new URL(decision.location).searchParams.get('next')
  }

  it('a next with auth_notice reaches issue without it and with the rest intact', async () => {
    expect(await nextReachingIssue('/es/s/test?a=1&auth_notice=store_session_failed&b=2')).toBe('/es/s/test?a=1&b=2')
  })

  it('auth_notice as the only parameter leaves the bare path', async () => {
    expect(await nextReachingIssue('/es?auth_notice=store_session_expired')).toBe('/es')
  })

  it('removes every repetition of the param', async () => {
    expect(await nextReachingIssue('/es?auth_notice=x&k=v&auth_notice=y')).toBe('/es?k=v')
  })

  it('without a query it does not change', async () => {
    expect(await nextReachingIssue('/es/s/test/checkout')).toBe('/es/s/test/checkout')
  })

  it('a query without the notice is not touched', async () => {
    expect(await nextReachingIssue('/es/s/test?q=a%20b&r=c+d')).toBe('/es/s/test?q=a%20b&r=c+d')
  })

  it('AUTH_NOTICE, a value equal to auth_notice and a path with that name are not touched', async () => {
    expect(await nextReachingIssue('/es?AUTH_NOTICE=x')).toBe('/es?AUTH_NOTICE=x')
    expect(await nextReachingIssue('/es?x=auth_notice')).toBe('/es?x=auth_notice')
    expect(await nextReachingIssue('/es/auth_notice')).toBe('/es/auth_notice')
  })

  it('does not introduce // at the start nor change a // in the middle of the path', async () => {
    const stripped = await nextReachingIssue('/es?auth_notice=x')
    expect(stripped).not.toStartWith('//')
    expect(await nextReachingIssue('/es//x?auth_notice=1')).toBe('/es//x')
  })

  it('an unsafe next with the notice still falls back to the home of the locale', async () => {
    expect(await nextReachingIssue('//evil.com?auth_notice=x', 'en')).toBe('/en')
    expect(await nextReachingIssue('/..//evil.com?auth_notice=x', 'en')).toBe('/en')
  })

  it('the result stays on the origin of the store', async () => {
    const next = await nextReachingIssue('/%2F%2Fevil.com?auth_notice=1')
    expect(new URL(next as string, STORE_ORIGIN).origin).toBe(STORE_ORIGIN)
  })

  it('a store that already has a session goes to next without the notice', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: 'u1' } }, error: null }))
    const decision = await run({ query: { next: '/es/s/test/my-orders?x=1&auth_notice=store_session_failed', locale: 'es', page: 'login' } })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/my-orders?x=1` })
  })

  it('without a secret the link of today carries the way back without the notice', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const decision = await run({ query: { next: '/es/s/test?auth_notice=store_session_failed', locale: 'es', page: 'login' } })
    expect(decision.location).toBe(`${APP}/es/login?redirect=${encodeURIComponent(`${STORE_ORIGIN}/es/s/test`)}`)
  })
})
