/**
 * Guard Store Session Rate Service Tests
 *
 * Rate limit of the handoff (spec 4.0.6): `start` per IP, `issue` per account.
 * If the counter table fails the guard lets the request through (T14).
 * The counter and the IP hash are mocked: no database.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

const hitPublicRateLimitData = mock(async (_args: { scope: string; keyHash: string; windowMs: number }): Promise<number> => 1)
const getClientIpHash = mock(async (): Promise<string | null> => 'ip-hash')

mock.module('@/features/global/data/hit-public-rate-limit.data', () => ({ hitPublicRateLimitData }))
mock.module('@/features/storefront/orders/utils/client-ip-hash', () => ({ getClientIpHash }))

const { guardStoreSessionRateService } = await import('@/features/auth/services/guard-store-session-rate.service')
const { MAX_STORE_SESSION_ISSUES_PER_USER, MAX_STORE_SESSION_STARTS_PER_IP } = await import(
  '@/features/auth/constants/store-session.constants'
)

let errorSpy: ReturnType<typeof mock>
const realError = console.error

beforeEach(() => {
  errorSpy = mock(() => {})
  console.error = errorSpy as unknown as typeof console.error
  hitPublicRateLimitData.mockReset()
  hitPublicRateLimitData.mockImplementation(async () => 1)
  getClientIpHash.mockReset()
  getClientIpHash.mockImplementation(async () => 'ip-hash')
})

afterEach(() => {
  console.error = realError
})

describe('guardStoreSessionRateService - start (per IP)', () => {
  it('counts under the start scope with the hash of the IP and the hour window', async () => {
    const result = await guardStoreSessionRateService('store-session-start')
    expect(result).toBe('ok')
    expect(hitPublicRateLimitData).toHaveBeenCalledWith({ scope: 'store-session-start', keyHash: 'ip-hash', windowMs: 3_600_000 })
  })

  it('ignores a keyHash passed by the caller (the key is always the IP)', async () => {
    await guardStoreSessionRateService('store-session-start', 'something-else')
    expect(hitPublicRateLimitData.mock.calls[0][0].keyHash).toBe('ip-hash')
  })

  it('without IP (local, tests) it does not count and lets through', async () => {
    getClientIpHash.mockImplementation(async () => null)
    expect(await guardStoreSessionRateService('store-session-start')).toBe('ok')
    expect(hitPublicRateLimitData).not.toHaveBeenCalled()
  })

  it('at the limit it still lets through; one more is limited', async () => {
    hitPublicRateLimitData.mockImplementation(async () => MAX_STORE_SESSION_STARTS_PER_IP)
    expect(await guardStoreSessionRateService('store-session-start')).toBe('ok')
    hitPublicRateLimitData.mockImplementation(async () => MAX_STORE_SESSION_STARTS_PER_IP + 1)
    expect(await guardStoreSessionRateService('store-session-start')).toBe('limited')
  })

  it('the limit of start is 60 per hour', () => {
    expect(MAX_STORE_SESSION_STARTS_PER_IP).toBe(60)
  })

  it('the table fails: lets through and logs', async () => {
    hitPublicRateLimitData.mockImplementation(async () => {
      throw new Error('db down secret-detail')
    })
    expect(await guardStoreSessionRateService('store-session-start')).toBe('ok')
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(String(errorSpy.mock.calls[0][0])).toContain('[store-session] rate limit unavailable')
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })

  it('the IP hash lookup fails: lets through and logs', async () => {
    getClientIpHash.mockImplementation(async () => {
      throw new Error('no request context')
    })
    expect(await guardStoreSessionRateService('store-session-start')).toBe('ok')
    expect(errorSpy).toHaveBeenCalledTimes(1)
  })
})

describe('guardStoreSessionRateService - issue (per account)', () => {
  const KEY = 'a'.repeat(64)

  it('counts under the issue scope with the key of the account, and never reads the IP', async () => {
    expect(await guardStoreSessionRateService('store-session-issue', KEY)).toBe('ok')
    expect(hitPublicRateLimitData).toHaveBeenCalledWith({ scope: 'store-session-issue', keyHash: KEY, windowMs: 3_600_000 })
    expect(getClientIpHash).not.toHaveBeenCalled()
  })

  it('without a key it does not count', async () => {
    expect(await guardStoreSessionRateService('store-session-issue')).toBe('ok')
    expect(hitPublicRateLimitData).not.toHaveBeenCalled()
  })

  it('at the limit it still lets through; one more is limited', async () => {
    hitPublicRateLimitData.mockImplementation(async () => MAX_STORE_SESSION_ISSUES_PER_USER)
    expect(await guardStoreSessionRateService('store-session-issue', KEY)).toBe('ok')
    hitPublicRateLimitData.mockImplementation(async () => MAX_STORE_SESSION_ISSUES_PER_USER + 1)
    expect(await guardStoreSessionRateService('store-session-issue', KEY)).toBe('limited')
  })

  it('the limit of issue is 30 per hour', () => {
    expect(MAX_STORE_SESSION_ISSUES_PER_USER).toBe(30)
  })

  it('the table fails: lets through and logs', async () => {
    hitPublicRateLimitData.mockImplementation(async () => {
      throw new Error('db down')
    })
    expect(await guardStoreSessionRateService('store-session-issue', KEY)).toBe('ok')
    expect(errorSpy).toHaveBeenCalledTimes(1)
  })
})
