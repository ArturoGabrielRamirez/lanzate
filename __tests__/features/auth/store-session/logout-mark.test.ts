/**
 * Store Logout Mark Tests
 *
 * handleStoreLogoutAction leaves a "signed out on purpose" cookie on the store
 * host (spec 4.0.1 and 4.4) so `start` can ask `issue` to let the person choose.
 * Only on a host with the shape of a store; never when signOut fails; and if
 * reading headers()/cookies() or writing the cookie fails, the logout still
 * succeeds. No database, no network: Supabase, next/headers and the log are mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'

type CookieOptions = Record<string, unknown>

const signOut = mock(async (_options?: unknown): Promise<{ error: unknown }> => ({ error: null }))
const createClient = mock(async () => ({ auth: { signOut } }))
const getAuthUser = mock(async (): Promise<{ id: string } | null> => ({ id: 'supabase-1' }))
const getUserBySupabaseId = mock(async (_id: string): Promise<{ id: string } | null> => ({ id: 'db-user-1' }))
const fireLog = mock((_entry: unknown) => {})
const revalidatePath = mock((_path: string) => {})

const cookieSet = mock((_name: string, _value: string, _options: CookieOptions) => {})
let requestHeaders: Record<string, string> = {}
let headersThrows = false
let cookiesThrows = false

const headers = mock(async () => {
  if (headersThrows) throw new Error('headers() outside a request')
  return new Headers(requestHeaders)
})
const cookies = mock(async () => {
  if (cookiesThrows) throw new Error('cookies() outside a request')
  return { set: cookieSet }
})

mock.module('@/lib/supabase/server', () => ({ createClient }))
mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', { getAuthUser }))
mock.module('@/features/auth/data', () => mockBarrelExports('features/auth/data/index.ts', { getUserBySupabaseId }))
mock.module('@/features/global/utils/fire-log', () => ({ fireLog }))
mock.module('next/cache', () => ({ revalidatePath }))
mock.module('next/headers', () => ({ cookies, headers }))

const { handleStoreLogoutAction } = await import('@/features/auth/actions/handle-store-logout.action')
const { AUTH_ERROR_MESSAGES, AUTH_SUCCESS_MESSAGES } = await import('@/features/auth/constants')

const STORE_LOCAL = { host: 'test.localhost:3000' }
const STORE_PROD = { host: 'test.lanzate.app', 'x-forwarded-proto': 'https' }

let savedApp: string | undefined
let errorSpy: ReturnType<typeof mock>
const realConsoleError = console.error

beforeEach(() => {
  savedApp = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error

  requestHeaders = STORE_LOCAL
  headersThrows = false
  cookiesThrows = false
  signOut.mockReset()
  signOut.mockImplementation(async () => ({ error: null }))
  getAuthUser.mockReset()
  getAuthUser.mockImplementation(async () => ({ id: 'supabase-1' }))
  getUserBySupabaseId.mockReset()
  getUserBySupabaseId.mockImplementation(async () => ({ id: 'db-user-1' }))
  cookieSet.mockReset()
  headers.mockClear()
  cookies.mockClear()
  fireLog.mockClear()
  revalidatePath.mockClear()
})

afterEach(() => {
  console.error = realConsoleError
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
})

describe('handleStoreLogoutAction - leaves the mark on a store host', () => {
  it('local store (http): plain name, value 1, HttpOnly, Lax, Path=/, 7 days, no Secure, no domain', async () => {
    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(result.message).toBe(AUTH_SUCCESS_MESSAGES.LOGOUT)
    expect(cookieSet).toHaveBeenCalledTimes(1)
    const [name, value, options] = cookieSet.mock.calls[0]
    expect(name).toBe('lz-store-logout')
    expect(value).toBe('1')
    expect(options).toEqual({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800, secure: false })
    expect(options).not.toHaveProperty('domain')
  })

  it('production (https): __Host- name and Secure', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
    requestHeaders = STORE_PROD

    await handleStoreLogoutAction()

    expect(cookieSet).toHaveBeenCalledTimes(1)
    const [name, value, options] = cookieSet.mock.calls[0]
    expect(name).toBe('__Host-lz-store-logout')
    expect(value).toBe('1')
    expect(options).toEqual({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 604800, secure: true })
    // __Host- requires no Domain and Path=/
    expect(options).not.toHaveProperty('domain')
  })

  it('the host comes from x-forwarded-host when present', async () => {
    requestHeaders = { host: 'internal:8080', 'x-forwarded-host': 'test.localhost:3000' }

    await handleStoreLogoutAction()

    expect(cookieSet).toHaveBeenCalledTimes(1)
    expect(cookieSet.mock.calls[0][0]).toBe('lz-store-logout')
  })

  it('the order is signOut, then the mark, then revalidatePath', async () => {
    const order: string[] = []
    signOut.mockImplementation(async () => {
      order.push('signOut')
      return { error: null }
    })
    cookieSet.mockImplementation(() => {
      order.push('mark')
    })
    revalidatePath.mockImplementation(() => {
      order.push('revalidate')
    })

    await handleStoreLogoutAction()

    expect(order).toEqual(['signOut', 'mark', 'revalidate'])
    revalidatePath.mockImplementation(() => {})
  })

  it('signOut is still local scope', async () => {
    await handleStoreLogoutAction()
    expect(signOut.mock.calls[0]).toEqual([{ scope: 'local' }])
  })
})

describe('handleStoreLogoutAction - no mark where it makes no sense', () => {
  it.each([
    ['the root host (local)', { host: 'localhost:3000' }],
    ['the root host (production)', { host: 'lanzate.app', 'x-forwarded-proto': 'https' }],
    ['www', { host: 'www.lanzate.app', 'x-forwarded-proto': 'https' }],
    ['a preview of Vercel', { host: 'tenant---rama.vercel.app', 'x-forwarded-proto': 'https' }],
    ['another domain', { host: 'evil.com', 'x-forwarded-proto': 'https' }],
    ['a store on another port', { host: 'test.localhost:4000' }],
  ])('%s: the logout succeeds and no cookie is written', async (_label, hdrs) => {
    requestHeaders = hdrs

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).toHaveBeenCalledWith('/')
  })
})

describe('handleStoreLogoutAction - signOut fails', () => {
  it('no cookie, generic error (not the Supabase message), no revalidation', async () => {
    signOut.mockImplementation(async () => ({ error: { message: 'secret detail from supabase' } }))

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(AUTH_ERROR_MESSAGES.GENERIC_ERROR)
    expect(result.message).not.toContain('secret detail')
    expect(cookieSet).not.toHaveBeenCalled()
    expect(headers).not.toHaveBeenCalled()
    expect(cookies).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})

describe('handleStoreLogoutAction - the mark is an improvement, not a condition', () => {
  it('headers() throws: the logout still succeeds, no cookie, a fixed log without the error text', async () => {
    headersThrows = true

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(result.message).toBe(AUTH_SUCCESS_MESSAGES.LOGOUT)
    expect(cookieSet).not.toHaveBeenCalled()
    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(errorSpy).toHaveBeenCalledWith('[store-session] logout mark not set')
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('outside a request')
  })

  it('cookies() throws: the logout still succeeds, no cookie, same fixed log', async () => {
    cookiesThrows = true

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(cookieSet).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('[store-session] logout mark not set')
  })

  it('cookies().set throws: the logout still succeeds with the same fixed log', async () => {
    cookieSet.mockImplementation(() => {
      throw new Error('headers already sent')
    })

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(revalidatePath).toHaveBeenCalledWith('/')
    expect(errorSpy).toHaveBeenCalledWith('[store-session] logout mark not set')
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('headers already sent')
  })

  it('the log never carries the host or the account', async () => {
    headersThrows = true
    await handleStoreLogoutAction()
    const text = JSON.stringify(errorSpy.mock.calls)
    expect(text).not.toContain('test.localhost')
    expect(text).not.toContain('supabase-1')
    expect(text).not.toContain('db-user-1')
  })
})

describe('handleStoreLogoutAction - mark and session identity', () => {
  it('without a session before the logout the mark is still written (spec 4.4: after a signOut without error)', async () => {
    getAuthUser.mockImplementation(async () => null)

    const result = await handleStoreLogoutAction()

    expect(result.hasError).toBe(false)
    expect(cookieSet).toHaveBeenCalledTimes(1)
    expect(fireLog).not.toHaveBeenCalled()
  })

  it('still logs USER_LOGOUT once when the mark is written', async () => {
    await handleStoreLogoutAction()
    expect(fireLog).toHaveBeenCalledTimes(1)
  })
})
