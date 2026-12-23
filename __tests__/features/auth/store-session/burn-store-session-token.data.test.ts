/**
 * Burn Store Session Token Data Tests
 *
 * Redeems a `hashed_token` with a throwaway anon client (never the request
 * client, so no cookies), then revokes the resulting session locally with the
 * service client. Never throws. Supabase is mocked: no network.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

type VerifyResult = {
  data: { session: { access_token: string } | null }
  error: { code?: string; status?: number; message: string } | null
}

const verifyOtp = mock(
  async (_args: { token_hash: string; type: string }): Promise<VerifyResult> => ({ data: { session: null }, error: { message: 'not set' } }),
)
const createClient = mock((_url: string, _key: string, _options: unknown) => ({ auth: { verifyOtp } }))
const adminSignOut = mock(async (_jwt: string, _scope?: string): Promise<{ error: { code?: string; status?: number } | null }> => ({ error: null }))

mock.module('@supabase/supabase-js', () => ({ createClient }))
mock.module('@/features/core', () => ({ supabaseAdmin: { auth: { admin: { signOut: adminSignOut } } } }))

const { burnStoreSessionTokenData } = await import('@/features/auth/data/burn-store-session-token.data')

let errorSpy: ReturnType<typeof mock>
const realError = console.error
let savedUrl: string | undefined
let savedKey: string | undefined

beforeEach(() => {
  savedUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  savedKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.test'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-for-tests'
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error
  verifyOtp.mockReset()
  verifyOtp.mockImplementation(async () => ({ data: { session: { access_token: 'access-jwt' } }, error: null }))
  createClient.mockClear()
  adminSignOut.mockReset()
  adminSignOut.mockImplementation(async () => ({ error: null }))
})

afterEach(() => {
  console.error = realError
  if (savedUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
  else process.env.NEXT_PUBLIC_SUPABASE_URL = savedUrl
  if (savedKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = savedKey
})

describe('burnStoreSessionTokenData', () => {
  it('redeems with a client that does not persist the session or refresh tokens', async () => {
    await burnStoreSessionTokenData('hash-1')
    expect(createClient).toHaveBeenCalledTimes(1)
    expect(createClient.mock.calls[0]).toEqual([
      'https://example.supabase.test',
      'anon-key-for-tests',
      { auth: { autoRefreshToken: false, persistSession: false } },
    ])
  })

  it('uses the magiclink type by default and the given type when passed', async () => {
    await burnStoreSessionTokenData('hash-1')
    expect(verifyOtp.mock.calls[0][0]).toEqual({ token_hash: 'hash-1', type: 'magiclink' })
    await burnStoreSessionTokenData('hash-2', 'email')
    expect(verifyOtp.mock.calls[1][0]).toEqual({ token_hash: 'hash-2', type: 'email' })
  })

  it('revokes the new session with the service client and the local scope, then returns true', async () => {
    expect(await burnStoreSessionTokenData('hash-1')).toBe(true)
    expect(adminSignOut).toHaveBeenCalledTimes(1)
    expect(adminSignOut).toHaveBeenCalledWith('access-jwt', 'local')
  })

  it('a token already used or expired: returns false and revokes nothing', async () => {
    verifyOtp.mockImplementation(async () => ({ data: { session: null }, error: { code: 'otp_expired', status: 403, message: 'x' } }))
    expect(await burnStoreSessionTokenData('hash-1')).toBe(false)
    expect(adminSignOut).not.toHaveBeenCalled()
    expect(String(errorSpy.mock.calls[0][0])).toContain('code=otp_expired status=403')
  })

  it('an answer with no session and no error: false', async () => {
    verifyOtp.mockImplementation(async () => ({ data: { session: null }, error: null }))
    expect(await burnStoreSessionTokenData('hash-1')).toBe(false)
    expect(adminSignOut).not.toHaveBeenCalled()
  })

  it('the revoke fails: still true (the token is consumed) and it logs', async () => {
    adminSignOut.mockImplementation(async () => ({ error: { code: 'x', status: 500 } }))
    expect(await burnStoreSessionTokenData('hash-1')).toBe(true)
    expect(String(errorSpy.mock.calls[0][0])).toContain('burn signOut failed')
  })

  it('never throws: verifyOtp throws', async () => {
    verifyOtp.mockImplementation(async () => {
      throw new Error('network down')
    })
    expect(await burnStoreSessionTokenData('hash-1')).toBe(false)
  })

  it('never throws: createClient throws', async () => {
    createClient.mockImplementationOnce(() => {
      throw new Error('bad config')
    })
    expect(await burnStoreSessionTokenData('hash-1')).toBe(false)
  })

  it('never throws: the revoke throws', async () => {
    adminSignOut.mockImplementation(async () => {
      throw new Error('boom')
    })
    expect(await burnStoreSessionTokenData('hash-1')).toBe(false)
  })

  it('never logs the token, the access token or the message of the error', async () => {
    verifyOtp.mockImplementation(async () => ({ data: { session: null }, error: { code: 'c', status: 400, message: 'secret-message hash-1' } }))
    await burnStoreSessionTokenData('hash-1')
    verifyOtp.mockImplementation(async () => {
      throw new Error('secret-thrown hash-1')
    })
    await burnStoreSessionTokenData('hash-1')
    const logged = JSON.stringify(errorSpy.mock.calls)
    expect(logged).not.toContain('hash-1')
    expect(logged).not.toContain('secret-message')
    expect(logged).not.toContain('secret-thrown')
  })
})
