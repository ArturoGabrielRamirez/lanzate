/**
 * Complete Store Session Service Tests
 *
 * Step 3 of the handoff (spec 4.3), the table row by row. Golden rule: once
 * the code opens, the token ends consumed in the same request (redeemed or
 * burned), and `verifyOtp` is never called when signature, host, visibility,
 * `state` or expiry fail. `clearStateCookie` is true only in steps 9, 11, 11b,
 * 12, 13 and 14. No database and no network.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import type { StoreSessionCodePayload } from '@/features/auth/types/store-session.types'

type AuthResult = {
  data: { session: unknown; user: { id: string } | null } | null
  error: { code?: string; message: string } | null
}

const USER_ID = '11111111-1111-1111-1111-111111111111'
const OTHER_USER_ID = '22222222-2222-2222-2222-222222222222'

const findStoreBySubdomainData = mock(async (_subdomain: string): Promise<unknown> => null)
const burnStoreSessionTokenData = mock(async (_token: string, _type?: string): Promise<boolean> => true)
const getUser = mock(async (): Promise<{ data: { user: { id: string } | null }; error: unknown }> => ({ data: { user: null }, error: null }))
const signOut = mock(async (_options?: { scope: string }): Promise<{ error: unknown }> => ({ error: null }))
const verifyOtp = mock(
  async (_args: { type: string; token_hash: string }): Promise<AuthResult> => ({ data: null, error: { message: 'not set' } }),
)
const createClient = mock(async (): Promise<unknown> => ({ auth: { getUser, signOut, verifyOtp } }))

mock.module('@/features/stores/data/find-store-by-subdomain.data', () => ({ findStoreBySubdomainData }))
mock.module('@/features/auth/data/burn-store-session-token.data', () => ({ burnStoreSessionTokenData }))
mock.module('@/lib/supabase/server', () => ({ createClient }))

const { completeStoreSessionService } = await import('@/features/auth/services/complete-store-session.service')
const { getStoreSessionKeys, hashStoreSessionState, sealStoreSessionCode } = await import('@/features/auth/utils/store-session-code')

const APP = 'http://localhost:3000'
const STORE_HOST = 'test.localhost:3000'
const STORE_ORIGIN = 'http://test.localhost:3000'
const SECRET = 'a'.repeat(16) + 'B'.repeat(16) + 'c0ffee'
const OTHER_SECRET = 'z'.repeat(40)
const NOW = 1_800_000_000_000
const STATE = 'the-state-of-this-browser'
const HASHED_TOKEN = 'hashed_token_value_abcdef'

const VISIBLE_STORE = { id: 's1', subdomain: 'test', storefrontEnabled: true, deletedAt: null }

function makePayload(overrides: Partial<StoreSessionCodePayload> = {}): StoreSessionCodePayload {
  return {
    h: STORE_HOST,
    sh: hashStoreSessionState(STATE),
    th: HASHED_TOKEN,
    uid: USER_ID,
    n: '/es/s/test/checkout?step=2',
    l: 'es',
    iat: NOW - 1_000,
    exp: NOW + 59_000,
    ...overrides,
  }
}

function sealWith(overrides: Partial<StoreSessionCodePayload> = {}): string {
  const keys = getStoreSessionKeys()
  if (!keys) throw new Error('keys missing in the test')
  return sealStoreSessionCode(makePayload(overrides), keys)
}

function run(
  overrides: {
    requestHost?: string
    query?: Record<string, string | undefined>
    stateCookie?: string | null
    code?: string
  } = {},
) {
  return completeStoreSessionService({
    requestHost: overrides.requestHost ?? STORE_HOST,
    query: overrides.query ?? { code: overrides.code ?? sealWith() },
    stateCookie: overrides.stateCookie === undefined ? STATE : overrides.stateCookie,
    now: NOW,
  })
}

function currentSession(userId: string | null) {
  getUser.mockImplementation(async () => ({ data: { user: userId ? { id: userId } : null }, error: null }))
}

function redeemOk(userId: string = USER_ID) {
  verifyOtp.mockImplementation(async () => ({ data: { session: { access_token: 'x' }, user: { id: userId } }, error: null }))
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
  burnStoreSessionTokenData.mockReset()
  burnStoreSessionTokenData.mockImplementation(async () => true)
  getUser.mockReset()
  currentSession(null)
  signOut.mockReset()
  signOut.mockImplementation(async () => ({ error: null }))
  verifyOtp.mockReset()
  redeemOk()
  createClient.mockReset()
  createClient.mockImplementation(async () => ({ auth: { getUser, signOut, verifyOtp } }))
})

afterEach(() => {
  if (savedApp === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = savedApp
  if (savedSecret === undefined) delete process.env.AUTH_HANDOFF_SECRET
  else process.env.AUTH_HANDOFF_SECRET = savedSecret
  console.error = realError
})

/** The token was handled in this request: burned, and never redeemed by the request client */
function expectBurnedNotRedeemed() {
  expect(burnStoreSessionTokenData).toHaveBeenCalledTimes(1)
  expect(burnStoreSessionTokenData.mock.calls[0]).toEqual([HASHED_TOKEN, 'magiclink'])
  expect(verifyOtp).not.toHaveBeenCalled()
}

function expectNothingConsumed() {
  expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
  expect(verifyOtp).not.toHaveBeenCalled()
}

describe('complete - step 14: everything fine', () => {
  it('redeems with the magiclink type and the token of the code, goes to next and clears the cookie', async () => {
    const decision = await run()

    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/checkout?step=2`, clearStateCookie: true, clearLogoutMark: true })
    expect(verifyOtp).toHaveBeenCalledTimes(1)
    expect(verifyOtp).toHaveBeenCalledWith({ type: 'magiclink', token_hash: HASHED_TOKEN })
    // Redeemed by the request client: nothing to burn
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
    expect(signOut).not.toHaveBeenCalled()
  })

  it('does not set a state cookie', async () => {
    const decision = await run()
    expect(decision.setStateCookie).toBeUndefined()
  })

  it('looks the store up by the subdomain of the host', async () => {
    await run()
    expect(findStoreBySubdomainData).toHaveBeenCalledWith('test')
  })

  it('the host of the request is normalized (upper case) before comparing with the code', async () => {
    const decision = await run({ requestHost: 'TEST.LocalHost:3000' })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es/s/test/checkout?step=2`)
    expect(verifyOtp).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['//evil.com', 'es'],
    ['https://evil.com/x', 'en'],
    ['/..//evil.com', 'en'],
  ])('a forged next %p (code sealed by us, but odd): the home of the store, no notice, stays in the store', async (n, l) => {
    const decision = await run({ code: sealWith({ n, l }) })
    expect(decision.location).toBe(`${STORE_ORIGIN}/${l}`)
    expect(decision.clearStateCookie).toBe(true)
  })
})

describe('complete - step 1: invalid query (no code to read, nothing burned, cookie untouched)', () => {
  it.each([
    ['no code and no error', {}],
    ['both code and error', { code: 'x', error: 'store_session_failed' }],
    ['an error that is not a known notice', { error: 'hacked' }],
    ['a code longer than the limit', { code: 'v1.'.padEnd(5000, 'a') }],
    ['an empty code', { code: '' }],
  ])('%s: home of the store with failed', async (_label, query) => {
    const decision = await run({ query })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expectNothingConsumed()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('on a host that is not a store: the home of the root without a notice', async () => {
    const decision = await run({ requestHost: 'evil.com', query: {} })
    expect(decision).toEqual({ location: `${APP}/es` })
  })
})

describe('complete - step 2: error from issue (cookie untouched)', () => {
  it.each(['store_session_expired', 'store_session_failed', 'store_session_unavailable', 'store_session_wait'])(
    '%s goes to the home of the store with that notice and does NOT clear the cookie',
    async (error) => {
      const decision = await run({ query: { error } })
      expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=${error}` })
      expect(decision.clearStateCookie).toBeUndefined()
      expectNothingConsumed()
      expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    },
  )

  it('an error does not need the secret', async () => {
    delete process.env.AUTH_HANDOFF_SECRET
    const decision = await run({ query: { error: 'store_session_wait' } })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_wait`)
  })
})

describe('complete - step 3: no keys', () => {
  it.each([
    ['missing', undefined],
    ['too short', 'a'.repeat(31)],
  ])('secret %s: unavailable, nothing can be read so nothing is burned, cookie untouched', async (_label, value) => {
    const code = sealWith()
    if (value === undefined) delete process.env.AUTH_HANDOFF_SECRET
    else process.env.AUTH_HANDOFF_SECRET = value
    const decision = await run({ code })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_unavailable` })
    expectNothingConsumed()
  })
})

describe('complete - step 4: a code that does not open (nothing burned, cookie untouched)', () => {
  it('a code that is not ours (malformed)', async () => {
    const decision = await run({ code: 'garbage' })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expectNothingConsumed()
  })

  it('a code with one altered byte (bad signature)', async () => {
    const code = sealWith()
    const body = code.slice(3)
    const flipped = body.slice(0, 20) + (body[20] === 'A' ? 'B' : 'A') + body.slice(21)
    const decision = await run({ code: `v1.${flipped}` })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(decision.clearStateCookie).toBeUndefined()
    expectNothingConsumed()
  })

  it('a code sealed with another secret', async () => {
    process.env.AUTH_HANDOFF_SECRET = OTHER_SECRET
    const foreign = sealWith()
    process.env.AUTH_HANDOFF_SECRET = SECRET
    const decision = await run({ code: foreign })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expectNothingConsumed()
  })

  it('does not touch the database or the request client', async () => {
    await run({ code: 'garbage' })
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(createClient).not.toHaveBeenCalled()
  })
})

describe('complete - step 6: code for another host (burned, cookie untouched)', () => {
  it('a code for another store: burned, failed in the locale of the code, no verifyOtp', async () => {
    const decision = await run({ code: sealWith({ h: 'other.localhost:3000', l: 'en' }) })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/en?auth_notice=store_session_failed` })
    expect(decision.clearStateCookie).toBeUndefined()
    expectBurnedNotRedeemed()
  })

  it('a code that reaches the root (not a store): burned and the home of the root, no notice', async () => {
    const decision = await run({ requestHost: 'localhost:3000', code: sealWith({ l: 'en' }) })
    expect(decision).toEqual({ location: `${APP}/en` })
    expectBurnedNotRedeemed()
  })

  it.each(['evil.com', 'tenant---rama.vercel.app', 'test.localhost:4000'])(
    'a code that reaches %s (not a store host): burned and the home of the root',
    async (requestHost) => {
      const decision = await run({ requestHost })
      expect(decision).toEqual({ location: `${APP}/es` })
      expectBurnedNotRedeemed()
    },
  )

  it('does not look the store up nor create the request client', async () => {
    await run({ code: sealWith({ h: 'other.localhost:3000' }) })
    expect(findStoreBySubdomainData).not.toHaveBeenCalled()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('an unknown locale in a code is replaced by the default', async () => {
    const decision = await run({ code: sealWith({ h: 'other.localhost:3000', l: 'fr' }) })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
  })
})

describe('complete - step 7: store not visible (burned, cookie untouched)', () => {
  it.each([
    ['does not exist', null],
    ['is closed', { ...VISIBLE_STORE, deletedAt: new Date('2026-01-01') }],
    ['is hidden', { ...VISIBLE_STORE, storefrontEnabled: false }],
  ])('a store that %s: burned, failed, no verifyOtp', async (_label, store) => {
    findStoreBySubdomainData.mockImplementation(async () => store)
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expect(decision.clearStateCookie).toBeUndefined()
    expectBurnedNotRedeemed()
  })

  it('findStoreBySubdomainData throws: burned, failed, no verifyOtp, no clearStateCookie, no throw', async () => {
    findStoreBySubdomainData.mockImplementation(async () => {
      throw new Error('db down secret-detail')
    })
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expect('clearStateCookie' in decision).toBe(false)
    expectBurnedNotRedeemed()
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })
})

describe('complete - createClient throws after the code opened and the store is visible', () => {
  it('burns the token, failed, no clearStateCookie, no verifyOtp, no throw', async () => {
    createClient.mockImplementation(async () => {
      throw new Error('missing env secret-detail')
    })
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expect('clearStateCookie' in decision).toBe(false)
    expectBurnedNotRedeemed()
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('secret-detail')
  })

  it('uses the locale of the code', async () => {
    createClient.mockImplementation(async () => {
      throw new Error('x')
    })
    const decision = await run({ code: sealWith({ l: 'en' }) })
    expect(decision.location).toBe(`${STORE_ORIGIN}/en?auth_notice=store_session_failed`)
  })
})

describe('complete - step 8: no state or it does not match (burned, cookie untouched)', () => {
  it('no cookie and no session: burned, failed, no clearStateCookie', async () => {
    const decision = await run({ stateCookie: null })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expectBurnedNotRedeemed()
  })

  it('an empty cookie counts as no cookie', async () => {
    const decision = await run({ stateCookie: '' })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expectBurnedNotRedeemed()
  })

  it('a cookie that does not match (another handoff in course): burned, failed, and the cookie is NOT cleared', async () => {
    const decision = await run({ stateCookie: 'the-state-of-another-handoff' })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed` })
    expect('clearStateCookie' in decision).toBe(false)
    expectBurnedNotRedeemed()
  })

  it('reload after the success (cookie gone, session of the same uid): burned, next without a notice', async () => {
    currentSession(USER_ID)
    const decision = await run({ stateCookie: null })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/checkout?step=2`, clearLogoutMark: true })
    expect(decision.location).not.toContain('auth_notice')
    expectBurnedNotRedeemed()
  })

  it('exchange of state (the victim has a session, the attacker made them open its code): burned and back to the own session', async () => {
    currentSession(USER_ID)
    const decision = await run({ stateCookie: 'the-state-of-the-victim' })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/checkout?step=2`, clearLogoutMark: true })
    expectBurnedNotRedeemed()
  })

  it('a code of another person while the store has a session of someone else: burned, failed, session untouched', async () => {
    currentSession(OTHER_USER_ID)
    const decision = await run({ stateCookie: null })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expectBurnedNotRedeemed()
    expect(signOut).not.toHaveBeenCalled()
  })

  it('getUser throws while checking the session: treated as no session', async () => {
    getUser.mockImplementation(async () => {
      throw new Error('boom')
    })
    const decision = await run({ stateCookie: null })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expectBurnedNotRedeemed()
  })

  it('a state mismatch wins over an expired code: failed, cookie untouched', async () => {
    const decision = await run({ stateCookie: 'another', code: sealWith({ exp: NOW - 1 }) })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect('clearStateCookie' in decision).toBe(false)
    expectBurnedNotRedeemed()
  })
})

describe('complete - step 9: expired code (burned, cookie cleared)', () => {
  it('burned, expired notice, clearStateCookie true, no verifyOtp', async () => {
    const decision = await run({ code: sealWith({ exp: NOW - 1 }) })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_expired`, clearStateCookie: true })
    expectBurnedNotRedeemed()
  })

  it('a code exactly at its expiry time is still valid', async () => {
    const decision = await run({ code: sealWith({ exp: NOW }) })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es/s/test/checkout?step=2`)
    expect(verifyOtp).toHaveBeenCalledTimes(1)
  })

  it('the notice is shown in the locale of the code', async () => {
    const decision = await run({ code: sealWith({ exp: NOW - 1, l: 'en' }) })
    expect(decision.location).toBe(`${STORE_ORIGIN}/en?auth_notice=store_session_expired`)
  })
})

describe('complete - step 11: the store already has the session of this person (burned, cookie cleared)', () => {
  it('burned, next without a notice, clearStateCookie true, no verifyOtp', async () => {
    currentSession(USER_ID)
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/checkout?step=2`, clearStateCookie: true, clearLogoutMark: true })
    expectBurnedNotRedeemed()
    expect(signOut).not.toHaveBeenCalled()
  })
})

describe('complete - step 11b: the store has the session of someone else', () => {
  it('closes that session locally before redeeming, then redeems and finishes', async () => {
    currentSession(OTHER_USER_ID)
    const order: string[] = []
    signOut.mockImplementation(async () => {
      order.push('signOut')
      return { error: null }
    })
    verifyOtp.mockImplementation(async () => {
      order.push('verifyOtp')
      return { data: { session: { access_token: 'x' }, user: { id: USER_ID } }, error: null }
    })

    const decision = await run()

    expect(order).toEqual(['signOut', 'verifyOtp'])
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es/s/test/checkout?step=2`, clearStateCookie: true, clearLogoutMark: true })
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('signOut throws: goes on and redeems anyway', async () => {
    currentSession(OTHER_USER_ID)
    signOut.mockImplementation(async () => {
      throw new Error('boom')
    })
    const decision = await run()
    expect(verifyOtp).toHaveBeenCalledTimes(1)
    expect(decision.clearStateCookie).toBe(true)
  })

  it('if the redeem fails after closing the other session: expired and the cookie is cleared (the store is left without a session)', async () => {
    currentSession(OTHER_USER_ID)
    verifyOtp.mockImplementation(async () => ({ data: null, error: { code: 'otp_expired', message: 'x' } }))
    const decision = await run()
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_expired`, clearStateCookie: true })
  })
})

describe('complete - step 12: the redeem fails (cookie cleared, token already useless so no burn)', () => {
  it('verifyOtp answers an error: expired', async () => {
    verifyOtp.mockImplementation(async () => ({ data: null, error: { code: 'otp_expired', message: 'Token has expired or is invalid' } }))
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_expired`, clearStateCookie: true })
    expect(burnStoreSessionTokenData).not.toHaveBeenCalled()
  })

  it('verifyOtp answers no session: expired', async () => {
    verifyOtp.mockImplementation(async () => ({ data: { session: null, user: null }, error: null }))
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_expired`, clearStateCookie: true })
  })

  it('verifyOtp throws: expired, no throw', async () => {
    verifyOtp.mockImplementation(async () => {
      throw new Error('network')
    })
    const decision = await run()
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_expired`, clearStateCookie: true })
  })

  it('logs only the error code, never the token', async () => {
    verifyOtp.mockImplementation(async () => ({ data: null, error: { code: 'otp_expired', message: `bad token ${HASHED_TOKEN}` } }))
    await run()
    const logged = JSON.stringify(errorSpy.mock.calls)
    expect(logged).toContain('otp_expired')
    expect(logged).not.toContain(HASHED_TOKEN)
  })
})

describe('complete - step 13: the redeemed session is of another person (defense)', () => {
  it('closes that session locally, failed, cookie cleared', async () => {
    redeemOk(OTHER_USER_ID)
    const decision = await run()
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(decision).toEqual({ location: `${STORE_ORIGIN}/es?auth_notice=store_session_failed`, clearStateCookie: true })
  })

  it('a missing user in the answer counts as a mismatch', async () => {
    verifyOtp.mockImplementation(async () => ({ data: { session: { access_token: 'x' }, user: null }, error: null }))
    const decision = await run()
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(decision.clearStateCookie).toBe(true)
  })

  it('signOut throws: still failed, no throw', async () => {
    redeemOk(OTHER_USER_ID)
    signOut.mockImplementation(async () => {
      throw new Error('boom')
    })
    const decision = await run()
    expect(decision.location).toBe(`${STORE_ORIGIN}/es?auth_notice=store_session_failed`)
    expect(decision.clearStateCookie).toBe(true)
  })
})

describe('complete - clearStateCookie matrix (spec 4.3)', () => {
  const cases: Array<[string, () => Promise<{ clearStateCookie?: boolean }>, boolean]> = [
    ['step 1 invalid query', () => run({ query: {} }), false],
    ['step 2 error from issue', () => run({ query: { error: 'store_session_failed' } }), false],
    ['step 3 no keys', async () => {
      const code = sealWith()
      delete process.env.AUTH_HANDOFF_SECRET
      return run({ code })
    }, false],
    ['step 4 code that does not open', () => run({ code: 'garbage' }), false],
    ['step 6 other host', () => run({ code: sealWith({ h: 'other.localhost:3000' }) }), false],
    ['step 7 hidden store', async () => {
      findStoreBySubdomainData.mockImplementation(async () => ({ ...VISIBLE_STORE, storefrontEnabled: false }))
      return run()
    }, false],
    ['step 8 no cookie', () => run({ stateCookie: null }), false],
    ['step 8 cookie that does not match', () => run({ stateCookie: 'other' }), false],
    ['step 9 expired', () => run({ code: sealWith({ exp: NOW - 1 }) }), true],
    ['step 11 same session', async () => {
      currentSession(USER_ID)
      return run()
    }, true],
    ['step 11b session of someone else', async () => {
      currentSession(OTHER_USER_ID)
      return run()
    }, true],
    ['step 12 redeem fails', async () => {
      verifyOtp.mockImplementation(async () => ({ data: null, error: { message: 'x' } }))
      return run()
    }, true],
    ['step 13 uid mismatch', async () => {
      redeemOk(OTHER_USER_ID)
      return run()
    }, true],
    ['step 14 all good', () => run(), true],
  ]

  it.each(cases)('%s -> clearStateCookie %p', async (_label, act, expected) => {
    const decision = await act()
    expect(decision.clearStateCookie === true).toBe(expected)
  })
})

describe('complete - clearLogoutMark matrix (spec 4.5)', () => {
  const cases: Array<[string, () => Promise<{ clearLogoutMark?: boolean }>, boolean]> = [
    ['step 1 invalid query', () => run({ query: {} }), false],
    ['step 2 error from issue', () => run({ query: { error: 'store_session_failed' } }), false],
    ['step 4 code that does not open', () => run({ code: 'garbage' }), false],
    ['step 6 other host', () => run({ code: sealWith({ h: 'other.localhost:3000' }) }), false],
    ['step 7 hidden store', async () => {
      findStoreBySubdomainData.mockImplementation(async () => ({ ...VISIBLE_STORE, storefrontEnabled: false }))
      return run()
    }, false],
    ['step 8 no cookie and no session', () => run({ stateCookie: null }), false],
    ['step 8 cookie that does not match and no session', () => run({ stateCookie: 'other' }), false],
    ['step 8 no cookie but the session of this uid', async () => {
      currentSession(USER_ID)
      return run({ stateCookie: null })
    }, true],
    ['step 8 no cookie and the session of someone else', async () => {
      currentSession(OTHER_USER_ID)
      return run({ stateCookie: null })
    }, false],
    ['step 9 expired', () => run({ code: sealWith({ exp: NOW - 1 }) }), false],
    ['step 11 same session', async () => {
      currentSession(USER_ID)
      return run()
    }, true],
    ['step 11b session of someone else', async () => {
      currentSession(OTHER_USER_ID)
      return run()
    }, true],
    ['step 12 redeem fails', async () => {
      verifyOtp.mockImplementation(async () => ({ data: null, error: { message: 'x' } }))
      return run()
    }, false],
    ['step 13 uid mismatch', async () => {
      redeemOk(OTHER_USER_ID)
      return run()
    }, false],
    ['step 14 all good', () => run(), true],
  ]

  it.each(cases)('%s -> clearLogoutMark %p', async (_label, act, expected) => {
    const decision = await act()
    expect(decision.clearLogoutMark === true).toBe(expected)
  })
})

describe('complete - golden rule: no way out leaves the token alive', () => {
  it('every exit after the code opens either redeems or burns exactly once', async () => {
    const scenarios: Array<() => Promise<unknown>> = [
      () => run({ code: sealWith({ h: 'other.localhost:3000' }) }),
      async () => {
        findStoreBySubdomainData.mockImplementation(async () => null)
        return run()
      },
      async () => {
        findStoreBySubdomainData.mockImplementation(async () => {
          throw new Error('x')
        })
        return run()
      },
      async () => {
        createClient.mockImplementation(async () => {
          throw new Error('x')
        })
        return run()
      },
      () => run({ stateCookie: null }),
      () => run({ code: sealWith({ exp: NOW - 1 }) }),
      async () => {
        currentSession(USER_ID)
        return run()
      },
      () => run(),
    ]

    for (const scenario of scenarios) {
      burnStoreSessionTokenData.mockClear()
      verifyOtp.mockClear()
      findStoreBySubdomainData.mockImplementation(async () => VISIBLE_STORE)
      createClient.mockImplementation(async () => ({ auth: { getUser, signOut, verifyOtp } }))
      currentSession(null)
      await scenario()
      expect(burnStoreSessionTokenData.mock.calls.length + verifyOtp.mock.calls.length).toBe(1)
    }
  })

  it('never logs the code, the token, the state or the secret', async () => {
    const code = sealWith()
    await run({ code, stateCookie: 'wrong-state' })
    await run({ code: sealWith({ exp: NOW - 1 }) })
    await run({ code: sealWith({ h: 'other.localhost:3000' }) })
    const logged = JSON.stringify(errorSpy.mock.calls)
    for (const secretValue of [code, HASHED_TOKEN, STATE, 'wrong-state', SECRET]) {
      expect(logged).not.toContain(secretValue)
    }
  })
})
