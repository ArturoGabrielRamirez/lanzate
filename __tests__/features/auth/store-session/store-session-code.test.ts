/**
 * Store Session Code Tests
 *
 * The sealed code carries a one-use Supabase credential (spec 4.0.3, 4.0.4).
 * It must round-trip, fail on any tampering, never leak the secret or the
 * token, and an expired code must still open so `complete` can burn it.
 */

import { afterEach, beforeEach, describe, expect, it, test } from 'bun:test'

import type { StoreSessionCodePayload } from '@/features/auth/types/store-session.types'
import {
  generateStoreSessionState,
  getStoreSessionKeys,
  hashStoreSessionState,
  openStoreSessionCode,
  sealStoreSessionCode,
  storeSessionStateMatches,
} from '@/features/auth/utils/store-session-code'

const SECRET = 'a'.repeat(16) + 'B'.repeat(16) + 'c0ffee'
const OTHER_SECRET = 'z'.repeat(40)
const HASHED_TOKEN = 'pkce_hashed_token_value_1234567890abcdef'
const NOW = 1_800_000_000_000

function makePayload(overrides: Partial<StoreSessionCodePayload> = {}): StoreSessionCodePayload {
  return {
    h: 'test.lanzate.app',
    sh: hashStoreSessionState('some-state'),
    th: HASHED_TOKEN,
    uid: '11111111-1111-1111-1111-111111111111',
    n: '/es/s/test/checkout?step=2#pay',
    l: 'es',
    iat: NOW,
    exp: NOW + 60_000,
    ...overrides,
  }
}

let originalSecret: string | undefined

beforeEach(() => {
  originalSecret = process.env.AUTH_HANDOFF_SECRET
  process.env.AUTH_HANDOFF_SECRET = SECRET
})

afterEach(() => {
  if (originalSecret === undefined) delete process.env.AUTH_HANDOFF_SECRET
  else process.env.AUTH_HANDOFF_SECRET = originalSecret
})

function keys() {
  const k = getStoreSessionKeys()
  if (!k) throw new Error('test setup: keys expected')
  return k
}

/** Flip one bit of the byte at `index` of the decoded body and re-encode it canonically */
function flipByte(code: string, index: number): string {
  const body = Buffer.from(code.slice(3), 'base64url')
  body[index] = body[index] ^ 0x01
  return `v1.${body.toString('base64url')}`
}

describe('getStoreSessionKeys', () => {
  it('returns keys with a 32-byte encryption key for a valid secret', () => {
    const k = getStoreSessionKeys()
    expect(k).not.toBeNull()
    expect(k?.encryptionKey.length).toBe(32)
  })

  it('is deterministic for the same secret and different for another one', () => {
    const a = getStoreSessionKeys()
    const b = getStoreSessionKeys()
    expect(a?.encryptionKey.equals(b!.encryptionKey)).toBe(true)
    process.env.AUTH_HANDOFF_SECRET = OTHER_SECRET
    const c = getStoreSessionKeys()
    expect(c?.encryptionKey.equals(a!.encryptionKey)).toBe(false)
  })

  it('returns null without a secret', () => {
    delete process.env.AUTH_HANDOFF_SECRET
    expect(getStoreSessionKeys()).toBeNull()
  })

  it('returns null with an empty secret', () => {
    process.env.AUTH_HANDOFF_SECRET = ''
    expect(getStoreSessionKeys()).toBeNull()
  })

  it('returns null with a secret shorter than 32 characters', () => {
    process.env.AUTH_HANDOFF_SECRET = 'x'.repeat(31)
    expect(getStoreSessionKeys()).toBeNull()
  })

  it('accepts a secret of exactly 32 characters', () => {
    process.env.AUTH_HANDOFF_SECRET = 'x'.repeat(32)
    expect(getStoreSessionKeys()).not.toBeNull()
  })

  it('does not throw and does not log the secret', () => {
    const logged: unknown[][] = []
    const original = { log: console.log, warn: console.warn, error: console.error }
    console.log = (...a) => void logged.push(a)
    console.warn = (...a) => void logged.push(a)
    console.error = (...a) => void logged.push(a)
    try {
      process.env.AUTH_HANDOFF_SECRET = 'short-secret-value'
      expect(() => getStoreSessionKeys()).not.toThrow()
      process.env.AUTH_HANDOFF_SECRET = SECRET
      expect(() => getStoreSessionKeys()).not.toThrow()
    } finally {
      console.log = original.log
      console.warn = original.warn
      console.error = original.error
    }
    expect(JSON.stringify(logged)).not.toContain('short-secret-value')
    expect(JSON.stringify(logged)).not.toContain(SECRET)
  })
})

describe('seal / open round trip', () => {
  it('opens a sealed code with the full payload and expired false', () => {
    const payload = makePayload()
    const code = sealStoreSessionCode(payload, keys())
    const opened = openStoreSessionCode(code, keys(), NOW + 1000)
    expect(opened).toEqual({ ok: true, payload, expired: false })
  })

  it('starts with the v1. prefix and is base64url only', () => {
    const code = sealStoreSessionCode(makePayload(), keys())
    expect(code.startsWith('v1.')).toBe(true)
    expect(code.slice(3)).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('does not contain the hashed token, the host or the path in clear', () => {
    const code = sealStoreSessionCode(makePayload(), keys())
    expect(code).not.toContain(HASHED_TOKEN)
    expect(Buffer.from(code.slice(3), 'base64url').toString('latin1')).not.toContain(HASHED_TOKEN)
    expect(Buffer.from(code.slice(3), 'base64url').toString('latin1')).not.toContain('test.lanzate.app')
    expect(code).not.toContain(SECRET)
  })

  it('uses a fresh IV: two seals of the same payload differ and both open', () => {
    const payload = makePayload()
    const a = sealStoreSessionCode(payload, keys())
    const b = sealStoreSessionCode(payload, keys())
    expect(a).not.toBe(b)
    expect(openStoreSessionCode(a, keys(), NOW).ok).toBe(true)
    expect(openStoreSessionCode(b, keys(), NOW).ok).toBe(true)
  })

  it('round trips non-ASCII, quotes and the longest next (1024 characters)', () => {
    const payload = makePayload({ n: `/${'"ñ'.repeat(511)}`, l: 'en' })
    const opened = openStoreSessionCode(sealStoreSessionCode(payload, keys()), keys(), NOW)
    expect(opened.ok && opened.payload.n).toBe(payload.n)
  })

  it('round trips many different payloads', () => {
    for (let i = 0; i < 200; i++) {
      const payload = makePayload({ n: `/es/s/shop-${i}?q=${'x'.repeat(i)}`, uid: `uid-${i}` })
      const opened = openStoreSessionCode(sealStoreSessionCode(payload, keys()), keys(), NOW)
      expect(opened.ok && opened.payload).toEqual(payload)
    }
  })
})

describe('openStoreSessionCode - tampering', () => {
  // body = iv (12) || ciphertext || tag (16)
  const code = () => sealStoreSessionCode(makePayload(), keys())

  it('a changed byte in the IV is bad_signature', () => {
    expect(openStoreSessionCode(flipByte(code(), 0), keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
    expect(openStoreSessionCode(flipByte(code(), 11), keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('a changed byte in the ciphertext is bad_signature', () => {
    expect(openStoreSessionCode(flipByte(code(), 12), keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
    const len = Buffer.from(code().slice(3), 'base64url').length
    expect(openStoreSessionCode(flipByte(code(), len - 17), keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('a changed byte in the tag is bad_signature', () => {
    const len = Buffer.from(code().slice(3), 'base64url').length
    expect(openStoreSessionCode(flipByte(code(), len - 16), keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
    expect(openStoreSessionCode(flipByte(code(), len - 1), keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('every single byte flip fails (no byte is unauthenticated)', () => {
    const c = code()
    const len = Buffer.from(c.slice(3), 'base64url').length
    for (let i = 0; i < len; i++) {
      const result = openStoreSessionCode(flipByte(c, i), keys(), NOW)
      expect(result.ok).toBe(false)
    }
  })

  it('a truncated or extended code fails', () => {
    const c = code()
    expect(openStoreSessionCode(c.slice(0, -4), keys(), NOW).ok).toBe(false)
    expect(openStoreSessionCode(`${c}AAAA`, keys(), NOW).ok).toBe(false)
  })

  it('a code sealed with another secret is bad_signature', () => {
    process.env.AUTH_HANDOFF_SECRET = OTHER_SECRET
    const otherCode = sealStoreSessionCode(makePayload(), keys())
    process.env.AUTH_HANDOFF_SECRET = SECRET
    expect(openStoreSessionCode(otherCode, keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
  })

  it('a non canonical base64url (altered trailing bits) is rejected, not opened', () => {
    // Find a code whose last base64url character has spare bits, then change only those bits
    for (let attempt = 0; attempt < 6; attempt++) {
      // vary the length so the byte count is not a multiple of 3 (otherwise no spare bits)
      const c = sealStoreSessionCode(makePayload({ n: `/${'x'.repeat(attempt)}` }), keys())
      const body = c.slice(3)
      const bytes = Buffer.from(body, 'base64url')
      const spare = (bytes.length * 8) % 6
      if (spare === 0) continue
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
      const last = alphabet.indexOf(body[body.length - 1])
      const mask = (1 << spare) - 1
      const alteredLast = alphabet[(last & ~mask) | ((last & mask) ^ 1)]
      const altered = `v1.${body.slice(0, -1)}${alteredLast}`
      expect(altered).not.toBe(c)
      // Buffer decoding alone would read the same bytes: the code must still refuse it
      expect(Buffer.from(altered.slice(3), 'base64url').equals(bytes)).toBe(true)
      expect(openStoreSessionCode(altered, keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
      return
    }
    throw new Error('test setup: no payload with spare bits found')
  })
})

describe('openStoreSessionCode - malformed input', () => {
  it.each([
    ['empty', ''],
    ['garbage', 'not a code'],
    ['no prefix', 'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz0123456789'],
    ['only the prefix', 'v1.'],
    ['another version', 'v2.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'],
    ['upper case prefix', 'V1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'],
    ['characters outside base64url', 'v1.@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@'],
    ['base64 with padding', 'v1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='],
    ['standard base64 characters', `v1.${'+/'.repeat(30)}`],
    ['too short to hold iv and tag', 'v1.AAAA'],
  ])('%s is malformed', (_label, input) => {
    expect(openStoreSessionCode(input, keys(), NOW)).toEqual({ ok: false, reason: 'malformed' })
  })

  it('a non string input is malformed and does not throw', () => {
    expect(openStoreSessionCode(undefined as unknown as string, keys(), NOW)).toEqual({ ok: false, reason: 'malformed' })
    expect(openStoreSessionCode(null as unknown as string, keys(), NOW)).toEqual({ ok: false, reason: 'malformed' })
  })

  it('well formed text that was never sealed is bad_signature', () => {
    const fake = `v1.${Buffer.alloc(64, 7).toString('base64url')}`
    expect(openStoreSessionCode(fake, keys(), NOW)).toEqual({ ok: false, reason: 'bad_signature' })
  })
})

describe('openStoreSessionCode - expiry', () => {
  it('opens a code past its exp with expired true and the full payload', () => {
    const payload = makePayload()
    const code = sealStoreSessionCode(payload, keys())
    const opened = openStoreSessionCode(code, keys(), payload.exp + 1)
    expect(opened).toEqual({ ok: true, payload, expired: true })
  })

  it('is not expired exactly at exp, and expired one ms after', () => {
    const payload = makePayload()
    const code = sealStoreSessionCode(payload, keys())
    const atExp = openStoreSessionCode(code, keys(), payload.exp)
    const after = openStoreSessionCode(code, keys(), payload.exp + 1)
    expect(atExp.ok && atExp.expired).toBe(false)
    expect(after.ok && after.expired).toBe(true)
  })

  it('opens a code far in the past (an old code is still burnable)', () => {
    const payload = makePayload()
    const opened = openStoreSessionCode(sealStoreSessionCode(payload, keys()), keys(), payload.exp + 86_400_000)
    expect(opened.ok && opened.payload.th).toBe(HASHED_TOKEN)
  })
})

describe('errors never contain the secret or the token', () => {
  it('no result of a failed open mentions the secret, the keys or the token', () => {
    const code = sealStoreSessionCode(makePayload(), keys())
    process.env.AUTH_HANDOFF_SECRET = OTHER_SECRET
    const results = [
      openStoreSessionCode(code, keys(), NOW),
      openStoreSessionCode('v1.garbage', keys(), NOW),
      openStoreSessionCode(flipByte(code, 20), keys(), NOW),
    ]
    const text = JSON.stringify(results)
    expect(text).not.toContain(SECRET)
    expect(text).not.toContain(OTHER_SECRET)
    expect(text).not.toContain(HASHED_TOKEN)
  })

  it('does not log anything while sealing, opening and failing', () => {
    const logged: unknown[][] = []
    const original = { log: console.log, warn: console.warn, error: console.error }
    console.log = (...a) => void logged.push(a)
    console.warn = (...a) => void logged.push(a)
    console.error = (...a) => void logged.push(a)
    try {
      const code = sealStoreSessionCode(makePayload(), keys())
      openStoreSessionCode(code, keys(), NOW)
      openStoreSessionCode(flipByte(code, 15), keys(), NOW)
    } finally {
      console.log = original.log
      console.warn = original.warn
      console.error = original.error
    }
    expect(logged).toEqual([])
  })
})

describe('state helpers', () => {
  it('generateStoreSessionState makes 43 base64url characters and never repeats', () => {
    const states = new Set(Array.from({ length: 50 }, () => generateStoreSessionState()))
    expect(states.size).toBe(50)
    for (const s of states) expect(s).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('hashStoreSessionState is 43 base64url characters and deterministic', () => {
    const hash = hashStoreSessionState('abc')
    expect(hash).toHaveLength(43)
    expect(hash).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(hashStoreSessionState('abc')).toBe(hash)
    expect(hashStoreSessionState('abd')).not.toBe(hash)
  })

  it('hash of a generated state is 43 characters', () => {
    expect(hashStoreSessionState(generateStoreSessionState())).toHaveLength(43)
  })

  it('storeSessionStateMatches accepts the right state and rejects others', () => {
    const state = generateStoreSessionState()
    const hash = hashStoreSessionState(state)
    expect(storeSessionStateMatches(state, hash)).toBe(true)
    expect(storeSessionStateMatches(generateStoreSessionState(), hash)).toBe(false)
    expect(storeSessionStateMatches('', hash)).toBe(false)
  })

  it('storeSessionStateMatches does not throw on a hash of another length', () => {
    const state = generateStoreSessionState()
    expect(storeSessionStateMatches(state, '')).toBe(false)
    expect(storeSessionStateMatches(state, 'short')).toBe(false)
    expect(storeSessionStateMatches(state, `${hashStoreSessionState(state)}x`)).toBe(false)
  })

  it('storeSessionStateMatches is case sensitive on the hash', () => {
    const state = generateStoreSessionState()
    const hash = hashStoreSessionState(state)
    expect(storeSessionStateMatches(state, hash.toUpperCase() === hash ? hash.toLowerCase() : hash.toUpperCase())).toBe(false)
  })
})

describe('known limit (accepted, minor, does not block)', () => {
  // A valid `next` of 1024 characters of 3 UTF-8 bytes each seals to more than the
  // 4096 cap of `code` in the complete schema, so `complete` would not read it.
  // Measured: about 4533 characters. Accepted by the coordinator: documented, not fixed.
  // When fixed (cap raised or next limited by bytes), turn this into a real test:
  // the sealed code of that next must be at most STORE_SESSION_CODE_MAX_LENGTH.
  test.todo("a valid next of '/' + 'あ'.repeat(1023) seals to at most STORE_SESSION_CODE_MAX_LENGTH (4096)", () => {})
})
