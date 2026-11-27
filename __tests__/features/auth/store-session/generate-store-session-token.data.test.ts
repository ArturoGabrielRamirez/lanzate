/**
 * Generate Store Session Token Data Tests
 *
 * `generateLink` only returns the data (it does not send a mail). The data
 * function never throws, maps 429 to `rate_limited` and logs only the error
 * code and status. Supabase is mocked: no network.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

type GenerateLinkResult = {
  data: { properties?: { hashed_token?: string }; user?: { id?: string } } | null
  error: { code?: string; status?: number; message: string } | null
}

const generateLink = mock(
  async (_args: { type: string; email: string }): Promise<GenerateLinkResult> => ({ data: null, error: { message: 'not set' } }),
)

mock.module('@/features/core', () => ({ supabaseAdmin: { auth: { admin: { generateLink } } } }))

const { generateStoreSessionTokenData } = await import('@/features/auth/data/generate-store-session-token.data')

let errorSpy: ReturnType<typeof mock>
const realError = console.error

beforeEach(() => {
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error
  generateLink.mockReset()
})

afterEach(() => {
  console.error = realError
})

describe('generateStoreSessionTokenData', () => {
  it('returns the hashed token and the user id, asking for a magiclink without redirectTo', async () => {
    generateLink.mockImplementation(async () => ({
      data: { properties: { hashed_token: 'hash-1' }, user: { id: 'user-1' } },
      error: null,
    }))

    const result = await generateStoreSessionTokenData('buyer@example.com')

    expect(result).toEqual({ ok: true, hashedToken: 'hash-1', userId: 'user-1' })
    expect(generateLink).toHaveBeenCalledTimes(1)
    expect(generateLink.mock.calls[0][0]).toEqual({ type: 'magiclink', email: 'buyer@example.com' })
  })

  it('status 429 is rate_limited', async () => {
    generateLink.mockImplementation(async () => ({ data: null, error: { code: 'over_email_send_rate_limit', status: 429, message: 'x' } }))
    expect(await generateStoreSessionTokenData('a@b.c')).toEqual({ ok: false, reason: 'rate_limited' })
  })

  it('any other error is error', async () => {
    generateLink.mockImplementation(async () => ({ data: null, error: { code: 'user_not_found', status: 404, message: 'x' } }))
    expect(await generateStoreSessionTokenData('a@b.c')).toEqual({ ok: false, reason: 'error' })
  })

  it('an error without code or status is error and logs "unknown"', async () => {
    generateLink.mockImplementation(async () => ({ data: null, error: { message: 'x' } }))
    expect(await generateStoreSessionTokenData('a@b.c')).toEqual({ ok: false, reason: 'error' })
    expect(String(errorSpy.mock.calls[0][0])).toContain('code=unknown status=unknown')
  })

  it.each([
    ['no hashed token', { properties: {}, user: { id: 'u' } }],
    ['no user', { properties: { hashed_token: 'h' } }],
    ['no properties', { user: { id: 'u' } }],
    ['no data at all', null],
  ])('an answer with %s is error', async (_label, data) => {
    generateLink.mockImplementation(async () => ({ data: data as GenerateLinkResult['data'], error: null }))
    expect(await generateStoreSessionTokenData('a@b.c')).toEqual({ ok: false, reason: 'error' })
  })

  it('never throws: a thrown error is error', async () => {
    generateLink.mockImplementation(async () => {
      throw new Error('network down')
    })
    expect(await generateStoreSessionTokenData('a@b.c')).toEqual({ ok: false, reason: 'error' })
  })

  it('never logs the email, the token or the message of the error', async () => {
    generateLink.mockImplementation(async () => ({ data: null, error: { code: 'x', status: 500, message: 'secret-message buyer@example.com' } }))
    await generateStoreSessionTokenData('buyer@example.com')
    generateLink.mockImplementation(async () => {
      throw new Error('secret-thrown buyer@example.com')
    })
    await generateStoreSessionTokenData('buyer@example.com')
    const logged = JSON.stringify(errorSpy.mock.calls)
    expect(logged).not.toContain('buyer@example.com')
    expect(logged).not.toContain('secret-message')
    expect(logged).not.toContain('secret-thrown')
  })
})
