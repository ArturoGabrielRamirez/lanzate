/**
 * GET /auth/callback: every way back to the login keeps a safe `redirect`,
 * and the happy path is unchanged. The real GET runs; only the seams
 * (Supabase client, data/services barrels, claimable-orders count, headers)
 * are mocked, so there is no network and no database.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'

type Err = { message: string } | null

const exchangeCodeForSession = mock(async (_code: string): Promise<{ error: Err }> => ({ error: null }))
const getUser = mock(async (): Promise<{ data: { user: unknown }; error: Err }> => ({
  data: { user: { id: 'u1', email: 'Ana@Example.com', user_metadata: { full_name: 'Ana' } } },
  error: null,
}))
const createClient = mock(async () => ({ auth: { exchangeCodeForSession, getUser } }))
const getUserBySupabaseId = mock(async (_id: string): Promise<unknown> => null)
const updateUserData = mock(async (..._args: unknown[]) => ({}))
const ensureDbUserService = mock(async (..._args: unknown[]): Promise<unknown> => ({}))
const deleteAuthUserData = mock(async (_id: string) => undefined)
const countClaimable = mock(async (..._args: unknown[]): Promise<number> => 0)

const readyUser = { id: 'db1', displayName: 'Ana', termsAcceptedVersion: 1, birthDate: new Date('1990-01-01'), claimPromptDismissedAt: null }

mock.module('@/lib/supabase/server', () => ({ createClient }))
mock.module('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8', 'user-agent': 'test' }),
}))
mock.module('@/features/auth/data', () => mockBarrelExports('features/auth/data/index.ts', { getUserBySupabaseId, updateUserData }))
mock.module('@/features/auth/services', () => mockBarrelExports('features/auth/services/index.ts', { ensureDbUserService }))
mock.module('@/features/auth/data/delete-auth-user.data', () => ({ deleteAuthUserData }))
mock.module('@/features/storefront/orders/data/count-claimable-orders-by-email.data', () => ({
  countClaimableOrdersByEmailData: countClaimable,
}))

const { GET } = await import('@/app/auth/callback/route')

const ORIGIN = 'https://lanzate.app'
const previousAppUrl = process.env.NEXT_PUBLIC_APP_URL
beforeAll(() => {
  process.env.NEXT_PUBLIC_APP_URL = 'https://lanzate.app'
})
afterAll(() => {
  if (previousAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = previousAppUrl
})

function call(query: Record<string, string>) {
  return GET(new Request(`${ORIGIN}/auth/callback?${new URLSearchParams(query).toString()}`))
}
async function locationOf(query: Record<string, string>) {
  const res = await call(query)
  return new URL(res.headers.get('location') as string)
}

beforeEach(() => {
  for (const m of [exchangeCodeForSession, getUser, createClient, getUserBySupabaseId, updateUserData, ensureDbUserService, deleteAuthUserData, countClaimable]) {
    m.mockClear()
  }
  exchangeCodeForSession.mockImplementation(async () => ({ error: null }))
  getUser.mockImplementation(async () => ({
    data: { user: { id: 'u1', email: 'Ana@Example.com', user_metadata: { full_name: 'Ana' } } },
    error: null,
  }))
  createClient.mockImplementation(async () => ({ auth: { exchangeCodeForSession, getUser } }))
  getUserBySupabaseId.mockImplementation(async () => readyUser)
  ensureDbUserService.mockImplementation(async () => readyUser)
  countClaimable.mockImplementation(async () => 0)
})

// Each branch that goes back to the login, with the query that triggers it
// and what the login address must carry besides `redirect`.
type Branch = {
  name: string
  query: Record<string, string>
  setup?: () => void
  expected: Record<string, string>
}
const BRANCHES: Branch[] = [
  { name: 'cancelled flow (access_denied)', query: { error: 'access_denied' }, expected: { info: 'oauth_cancelled' } },
  { name: 'cancelled flow (user_cancelled_authorize)', query: { error: 'user_cancelled_authorize' }, expected: { info: 'oauth_cancelled' } },
  {
    name: 'OAuth error',
    query: { error: 'server_error', error_description: 'boom' },
    expected: { error: 'oauth_error', message: 'boom' },
  },
  { name: 'missing code', query: {}, expected: { error: 'missing_code', message: 'Authorization code not provided' } },
  {
    name: 'failed code exchange',
    query: { code: 'abc' },
    setup: () => exchangeCodeForSession.mockImplementation(async () => ({ error: { message: 'bad' } })),
    expected: { error: 'exchange_failed', message: 'Failed to complete authentication' },
  },
  {
    name: 'user not read',
    query: { code: 'abc' },
    setup: () => getUser.mockImplementation(async () => ({ data: { user: null }, error: null })),
    expected: { error: 'user_fetch_failed', message: 'Failed to retrieve user information' },
  },
  {
    name: 'user not created',
    query: { code: 'abc' },
    setup: () => {
      getUserBySupabaseId.mockImplementation(async () => null)
      ensureDbUserService.mockImplementation(async () => {
        throw new Error('db down')
      })
    },
    expected: { error: 'user_creation_failed', message: 'account_creation_failed' },
  },
  {
    name: 'unexpected error',
    query: { code: 'abc' },
    setup: () => createClient.mockImplementation(async () => {
      throw new Error('kaboom')
    }),
    expected: { error: 'unexpected_error', message: 'An unexpected error occurred during authentication' },
  },
]

describe('GET /auth/callback: back to the login keeps redirect', () => {
  for (const branch of BRANCHES) {
    describe(branch.name, () => {
      const run = async (extra: Record<string, string>) => {
        branch.setup?.()
        return locationOf({ locale: 'es', ...branch.query, ...extra })
      }

      it('keeps a safe path redirect, after the other params', async () => {
        const url = await run({ redirect: '/dashboard/stores' })
        expect(url.pathname).toBe('/es/login')
        for (const [k, v] of Object.entries(branch.expected)) expect(url.searchParams.get(k)).toBe(v)
        expect(url.searchParams.get('redirect')).toBe('/dashboard/stores')
        expect([...url.searchParams.keys()].at(-1)).toBe('redirect')
      })

      it('keeps the full address of a store', async () => {
        const target = 'https://mystore.lanzate.app/es/s/mystore/checkout'
        const url = await run({ redirect: target })
        expect(url.searchParams.get('redirect')).toBe(target)
      })

      it('writes no redirect when none was given', async () => {
        const url = await run({})
        expect(url.pathname).toBe('/es/login')
        for (const [k, v] of Object.entries(branch.expected)) expect(url.searchParams.get(k)).toBe(v)
        expect(url.searchParams.has('redirect')).toBe(false)
      })

      it.each(['//evil.com', 'https://evil.com', 'javascript:alert(1)'])('drops an unsafe redirect (%s)', async (bad) => {
        const url = await run({ redirect: bad })
        expect(url.pathname).toBe('/es/login')
        for (const [k, v] of Object.entries(branch.expected)) expect(url.searchParams.get(k)).toBe(v)
        expect(url.searchParams.has('redirect')).toBe(false)
      })
    })
  }

  it('user_creation_failed deletes the auth user exactly once, and keeps the redirect', async () => {
    getUserBySupabaseId.mockImplementation(async () => null)
    ensureDbUserService.mockImplementation(async () => {
      throw new Error('db down')
    })
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '/profile' })
    expect(deleteAuthUserData).toHaveBeenCalledTimes(1)
    expect(deleteAuthUserData).toHaveBeenCalledWith('u1')
    expect(url.searchParams.get('redirect')).toBe('/profile')
  })

  it('user_creation_failed with a duplicate email reports email_already_exists', async () => {
    const { AUTH_ERROR_MESSAGES } = await import('@/features/auth/constants')
    getUserBySupabaseId.mockImplementation(async () => null)
    ensureDbUserService.mockImplementation(async () => {
      throw new Error(AUTH_ERROR_MESSAGES.USER_ALREADY_EXISTS)
    })
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '/profile' })
    expect(url.searchParams.get('message')).toBe('email_already_exists')
    expect(url.searchParams.get('redirect')).toBe('/profile')
  })

  it('uses the English locale and falls back to es for an invalid one', async () => {
    expect((await locationOf({ locale: 'en', error: 'access_denied' })).pathname).toBe('/en/login')
    expect((await locationOf({ locale: 'zz', error: 'access_denied' })).pathname).toBe('/es/login')
  })
})

describe('GET /auth/callback: happy path is unchanged', () => {
  it('goes to /<locale><redirect> when the person is ready', async () => {
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '/profile' })
    expect(url.toString()).toBe('https://lanzate.app/es/profile')
    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc')
  })

  it('goes to /<locale>/dashboard without redirect', async () => {
    const url = await locationOf({ locale: 'es', code: 'abc' })
    expect(url.toString()).toBe('https://lanzate.app/es/dashboard')
  })

  it('goes to the full address of a store as is', async () => {
    const target = 'https://mystore.lanzate.app/es/s/mystore/checkout'
    const res = await call({ locale: 'es', code: 'abc', redirect: target })
    expect(res.headers.get('location')).toBe(target)
  })

  it('ignores an unsafe redirect and lands on the dashboard', async () => {
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '//evil.com' })
    expect(url.toString()).toBe('https://lanzate.app/es/dashboard')
  })

  it('goes to the claim page with count and redirect when there are claimable orders', async () => {
    countClaimable.mockImplementation(async () => 2)
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '/profile' })
    expect(url.pathname).toBe('/es/profile/my-orders/claim')
    expect(url.searchParams.get('count')).toBe('2')
    expect(url.searchParams.get('redirect')).toBe('/profile')
    expect(countClaimable).toHaveBeenCalledWith('ana@example.com', null)
  })

  it('goes to the claim page without redirect when none was given', async () => {
    countClaimable.mockImplementation(async () => 2)
    const url = await locationOf({ locale: 'es', code: 'abc' })
    expect(url.pathname).toBe('/es/profile/my-orders/claim')
    expect(url.searchParams.get('count')).toBe('2')
    expect(url.searchParams.has('redirect')).toBe(false)
  })

  it('goes to accept-terms carrying the destination when terms are pending', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...readyUser, termsAcceptedVersion: 0 }))
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '/profile' })
    expect(url.pathname).toBe('/es/accept-terms')
    expect(url.searchParams.get('redirect')).toBe('/profile')
  })

  it('goes to accept-terms with /dashboard when terms are pending and no redirect was given', async () => {
    getUserBySupabaseId.mockImplementation(async () => ({ ...readyUser, birthDate: null }))
    const url = await locationOf({ locale: 'es', code: 'abc' })
    expect(url.pathname).toBe('/es/accept-terms')
    expect(url.searchParams.get('redirect')).toBe('/dashboard')
  })

  it('creates the db user on first arrival and does not delete the auth user', async () => {
    getUserBySupabaseId.mockImplementation(async () => null)
    ensureDbUserService.mockImplementation(async () => ({ ...readyUser, termsAcceptedVersion: 0 }))
    const url = await locationOf({ locale: 'es', code: 'abc', redirect: '/profile' })
    expect(ensureDbUserService).toHaveBeenCalledTimes(1)
    expect(deleteAuthUserData).not.toHaveBeenCalled()
    expect(url.pathname).toBe('/es/accept-terms')
  })
})
