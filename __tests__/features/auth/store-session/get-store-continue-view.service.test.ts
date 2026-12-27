/**
 * Get Store Continue View Service Tests
 *
 * What the "Continue as..." screen does (spec 4.2): a redirect or the data to
 * draw. Same filter as `issue`. It never throws: any failure ends in the home of
 * the root. The addresses it builds never carry `choose`. No database, no network.
 */

import { AuthSessionMissingError } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

const USER_ID = '11111111-1111-1111-1111-111111111111'

const findStoreBySubdomainData = mock(async (_subdomain: string): Promise<unknown> => null)
const getUserBySupabaseId = mock(async (_id: string): Promise<unknown> => null)
const getUser = mock(async (): Promise<{ data: { user: unknown }; error: unknown }> => ({ data: { user: null }, error: null }))
const createClient = mock(async (): Promise<unknown> => ({ auth: { getUser } }))

mock.module('@/features/stores/data/find-store-by-subdomain.data', () => ({ findStoreBySubdomainData }))
mock.module('@/features/auth/data/getUserBySupabaseId.data', () => ({ getUserBySupabaseId }))
mock.module('@/lib/supabase/server', () => ({ createClient }))

const { getStoreContinueViewService } = await import('@/features/auth/services/get-store-continue-view.service')
const { hashStoreSessionState } = await import('@/features/auth/utils/store-session-code')

const APP = 'http://localhost:3000'
const STORE_HOST = 'test.localhost:3000'
const STORE_ORIGIN = 'http://test.localhost:3000'
const SH = hashStoreSessionState('state-of-the-browser')
const CROP = { x: 1, y: 2, width: 3, height: 4, scale: 1 }

const VISIBLE_STORE = {
  id: 's1',
  subdomain: 'test',
  name: 'Tienda de prueba',
  logoUrl: 'https://cdn.example/logo.png',
  logoCrop: CROP,
  storefrontEnabled: true,
  deletedAt: null,
  ownerId: 'owner-1',
}
const DB_USER = { id: 'db1', username: 'maria', avatarUrl: 'https://cdn.example/a.png', isAnonymized: false }

function query(overrides: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return { host: STORE_HOST, sh: SH, next: '/es/s/test/checkout', page: 'login', ...overrides }
}

function issueAddress(extra = '', locale = 'es'): string {
  return `${APP}/auth/store-session/issue?host=${encodeURIComponent(STORE_HOST)}&sh=${SH}&next=${encodeURIComponent('/es/s/test/checkout')}&locale=${locale}&page=login${extra}`
}

let savedApp: string | undefined
let errorSpy: ReturnType<typeof mock>
const realError = console.error

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = APP
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error

  findStoreBySubdomainData.mockReset()
  findStoreBySubdomainData.mockImplementation(async () => VISIBLE_STORE)
  getUserBySupabaseId.mockReset()
  getUserBySupabaseId.mockImplementation(async () => DB_USER)
  getUser.mockReset()
  getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: 'maria@example.com' } }, error: null }))
  createClient.mockReset()
  createClient.mockImplementation(async () => ({ auth: { getUser } }))
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
  console.error = realError
})

describe('getStoreContinueViewService - with a session', () => {
  it('gives the view: store (only name, logo, crop), account, and the three addresses', async () => {
    const result = await getStoreContinueViewService('es', query())
    expect(result).toEqual({
      view: {
        store: { name: 'Tienda de prueba', logoUrl: 'https://cdn.example/logo.png', logoCrop: CROP },
        account: { username: 'maria', email: 'maria@example.com', avatarUrl: 'https://cdn.example/a.png' },
        continueUrl: issueAddress(),
        loginUrl: `${APP}/es/login?redirect=${encodeURIComponent(issueAddress())}`,
        backToStoreUrl: `${STORE_ORIGIN}/es`,
        locale: 'es',
      },
    })
  })

  it('no address carries choose, not even when the query does', async () => {
    const result = await getStoreContinueViewService('es', query({ choose: '1' }))
    if (!('view' in result)) throw new Error('expected a view')
    for (const address of [result.view.continueUrl, result.view.loginUrl, result.view.backToStoreUrl]) {
      expect(address).not.toContain('choose')
    }
  })

  it('continueUrl is on the root (issue), never on the store', async () => {
    const result = await getStoreContinueViewService('es', query())
    if (!('view' in result)) throw new Error('expected a view')
    expect(new URL(result.view.continueUrl).origin).toBe(APP)
    expect(new URL(result.view.continueUrl).pathname).toBe('/auth/store-session/issue')
  })

  it('the login address comes back to continueUrl (the same one `issue` builds)', async () => {
    const result = await getStoreContinueViewService('es', query())
    if (!('view' in result)) throw new Error('expected a view')
    expect(new URL(result.view.loginUrl).searchParams.get('redirect')).toBe(result.view.continueUrl)
  })

  it('page=signup builds the signup address', async () => {
    const result = await getStoreContinueViewService('es', query({ page: 'signup' }))
    if (!('view' in result)) throw new Error('expected a view')
    expect(new URL(result.view.loginUrl).pathname).toBe('/es/signup')
  })

  it('the language of the path wins over a locale in the query', async () => {
    const result = await getStoreContinueViewService('en', query({ locale: 'es' }))
    if (!('view' in result)) throw new Error('expected a view')
    expect(result.view.locale).toBe('en')
    expect(new URL(result.view.loginUrl).pathname).toBe('/en/login')
    expect(result.view.backToStoreUrl).toBe(`${STORE_ORIGIN}/en`)
  })

  it('an account without email: email null', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID, email: undefined } }, error: null }))
    const result = await getStoreContinueViewService('es', query())
    if (!('view' in result)) throw new Error('expected a view')
    expect(result.view.account.email).toBeNull()
  })

  it('an account without avatar: avatarUrl null', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...DB_USER, avatarUrl: null }))
    const result = await getStoreContinueViewService('es', query())
    if (!('view' in result)) throw new Error('expected a view')
    expect(result.view.account.avatarUrl).toBeNull()
  })

  it('a hostile next is replaced by the home of the locale', async () => {
    const result = await getStoreContinueViewService('es', query({ next: '//evil.com' }))
    if (!('view' in result)) throw new Error('expected a view')
    expect(new URL(result.view.continueUrl).searchParams.get('next')).toBe('/es')
    expect(JSON.stringify(result)).not.toContain('evil')
  })

  it('claimed travels to continueUrl', async () => {
    const result = await getStoreContinueViewService('es', query({ claimed: '3' }))
    if (!('view' in result)) throw new Error('expected a view')
    expect(new URL(result.view.continueUrl).searchParams.get('claimed')).toBe('3')
  })

  it('looks the database user up by the id of Supabase', async () => {
    await getStoreContinueViewService('es', query())
    expect(getUserBySupabaseId).toHaveBeenCalledWith(USER_ID)
  })
})

describe('getStoreContinueViewService - the session', () => {
  it('no user: on to issue (without choose), which sends to the login', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: null }))
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: issueAddress() })
    expect(getUserBySupabaseId).not.toHaveBeenCalled()
  })

  it('AuthSessionMissingError: the same, on to issue without choose', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: new AuthSessionMissingError() }))
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: issueAddress() })
  })

  it('getUser answers another error: on to issue without choose (not the home), no view', async () => {
    getUser.mockImplementation(async () => ({ data: { user: null }, error: new Error('fetch failed') }))
    const result = await getStoreContinueViewService('es', query())
    expect(result).toEqual({ redirect: issueAddress() })
    expect((result as { redirect: string }).redirect).not.toContain('choose')
    expect(getUserBySupabaseId).not.toHaveBeenCalled()
  })

  it('an error with a user in data still goes to issue (an error is not trusted)', async () => {
    getUser.mockImplementation(async () => ({ data: { user: { id: USER_ID } }, error: new Error('odd') }))
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: issueAddress() })
  })

  it('getUser throws: the root home, does not throw, fixed log without the message', async () => {
    getUser.mockImplementation(async () => {
      throw new Error('boom secret-detail')
    })
    const result = await getStoreContinueViewService('es', query())
    expect(result).toEqual({ redirect: `${APP}/es` })
    expect(errorSpy).toHaveBeenCalled()
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })

  it('createClient throws: the root home', async () => {
    createClient.mockImplementation(async () => {
      throw new Error('missing env')
    })
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: `${APP}/es` })
  })
})

describe('getStoreContinueViewService - everything else goes to the root home', () => {
  it.each([
    ['does not exist', null],
    ['is closed', { ...VISIBLE_STORE, deletedAt: new Date('2026-01-01') }],
    ['is hidden', { ...VISIBLE_STORE, storefrontEnabled: false }],
  ])('a store that %s: the home, session never read', async (_label, store) => {
    findStoreBySubdomainData.mockImplementation(async () => store)
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: `${APP}/es` })
    expect(createClient).not.toHaveBeenCalled()
  })

  it.each([
    ['evil.com', 'evil.com'],
    ['the root itself', 'localhost:3000'],
    ['two levels', 'a.b.localhost:3000'],
    ['another port', 'test.localhost:4000'],
    ['a look-alike', 'test.localhost:3000.evil.com'],
  ])('a bad host (%s): the home in the language of the path, store never looked up', async (_label, host) => {
    const result = await getStoreContinueViewService('en', query({ host }))
    expect(result).toEqual({ redirect: `${APP}/en` })
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(createClient).not.toHaveBeenCalled()
  })

  it.each([
    ['sh badly formed', { sh: 'short' }],
    ['sh missing', { sh: undefined }],
    ['host missing', { host: undefined }],
    ['next missing', { next: undefined }],
    ['unknown page', { page: 'admin' }],
    ['claimed out of range', { claimed: '0' }],
  ])('an invalid query (%s): the home, nothing touched', async (_label, override) => {
    const result = await getStoreContinueViewService('es', query(override as Record<string, string | undefined>))
    expect(result).toEqual({ redirect: `${APP}/es` })
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('an unknown language in the path falls back to the default one', async () => {
    expect(await getStoreContinueViewService('fr', query({ sh: 'bad' }))).toEqual({ redirect: `${APP}/es` })
  })

  it('no query at all: the home, no throw', async () => {
    expect(await getStoreContinueViewService('es', {})).toEqual({ redirect: `${APP}/es` })
  })

  it('no row for the user (the data function throws): the home, no throw', async () => {
    getUserBySupabaseId.mockImplementation(async () => {
      throw new Error('not found')
    })
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: `${APP}/es` })
  })

  it('an anonymized account: the home, no view', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...DB_USER, isAnonymized: true }))
    expect(await getStoreContinueViewService('es', query())).toEqual({ redirect: `${APP}/es` })
  })

  it('findStoreBySubdomainData throws: the home, no throw, log without the message', async () => {
    findStoreBySubdomainData.mockImplementation(async () => {
      throw new Error('db down secret-detail')
    })
    expect(await getStoreContinueViewService('en', query())).toEqual({ redirect: `${APP}/en` })
    expect(errorSpy).toHaveBeenCalled()
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })
})
