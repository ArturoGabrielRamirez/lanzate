/**
 * Store Session Schema Tests
 *
 * Query schemas of the three handoff steps (spec 4.1 to 4.3). An invalid
 * query ends in a redirect, never a 400, so what matters here is which
 * inputs are valid and which defaults apply.
 */

import { describe, expect, it } from 'bun:test'

import { STORE_SESSION_NOTICES } from '@/features/auth/constants/store-session.constants'
import {
  completeStoreSessionQuerySchema,
  issueStoreSessionQuerySchema,
  startStoreSessionQuerySchema,
} from '@/features/auth/schemas/store-session.schema'
import { routing } from '@/i18n/routing'

const VALID_SH = 'A'.repeat(43)

function valid(schema: { isValidSync: (v: unknown) => boolean }, value: unknown): boolean {
  return schema.isValidSync(value)
}

describe('startStoreSessionQuerySchema', () => {
  it('accepts next only and applies the defaults', () => {
    const parsed = startStoreSessionQuerySchema.validateSync({ next: '/es/s/test' })
    expect(parsed).toEqual({ next: '/es/s/test', locale: routing.defaultLocale, page: 'login' })
  })

  it('accepts a known locale and page signup', () => {
    const parsed = startStoreSessionQuerySchema.validateSync({ next: '/es', locale: 'en', page: 'signup' })
    expect(parsed.locale).toBe('en')
    expect(parsed.page).toBe('signup')
  })

  it('rejects locale=fr, an empty locale and an unknown page', () => {
    expect(valid(startStoreSessionQuerySchema, { next: '/es', locale: 'fr' })).toBe(false)
    expect(valid(startStoreSessionQuerySchema, { next: '/es', locale: '' })).toBe(false)
    expect(valid(startStoreSessionQuerySchema, { next: '/es', page: 'otra' })).toBe(false)
  })

  it('requires next; rejects a next over 1024; accepts exactly 1024', () => {
    expect(valid(startStoreSessionQuerySchema, {})).toBe(false)
    expect(valid(startStoreSessionQuerySchema, { next: '' })).toBe(false)
    expect(valid(startStoreSessionQuerySchema, { next: `/${'a'.repeat(1024)}` })).toBe(false)
    expect(valid(startStoreSessionQuerySchema, { next: `/${'a'.repeat(1023)}` })).toBe(true)
  })
})

describe('issueStoreSessionQuerySchema', () => {
  const base = { host: 'test.lanzate.app', sh: VALID_SH, next: '/es' }

  it('accepts the required fields and applies the defaults', () => {
    const parsed = issueStoreSessionQuerySchema.validateSync(base)
    expect(parsed.locale).toBe(routing.defaultLocale)
    expect(parsed.page).toBe('login')
    expect(parsed.claimed).toBeUndefined()
  })

  it('rejects a badly formed sh', () => {
    for (const sh of ['', 'A'.repeat(42), 'A'.repeat(44), `${'A'.repeat(42)}=`, `${'A'.repeat(42)}+`, `${'A'.repeat(42)} `]) {
      expect(valid(issueStoreSessionQuerySchema, { ...base, sh })).toBe(false)
    }
    expect(valid(issueStoreSessionQuerySchema, { host: base.host, next: base.next })).toBe(false)
  })

  it('accepts base64url characters in sh', () => {
    expect(valid(issueStoreSessionQuerySchema, { ...base, sh: `${'-_aZ09'.repeat(7)}A` })).toBe(true)
  })

  it('rejects locale=fr, page=otra, a next over 1024 and a missing host', () => {
    expect(valid(issueStoreSessionQuerySchema, { ...base, locale: 'fr' })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { ...base, page: 'otra' })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { ...base, next: `/${'a'.repeat(1024)}` })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { sh: VALID_SH, next: '/es' })).toBe(false)
  })

  it('host: 253 characters pass, 254 fail', () => {
    expect(valid(issueStoreSessionQuerySchema, { ...base, host: 'a'.repeat(253) })).toBe(true)
    expect(valid(issueStoreSessionQuerySchema, { ...base, host: 'a'.repeat(254) })).toBe(false)
  })

  it('claimed: a string number becomes an integer; 0, 1001, decimals and text fail; 1 and 1000 pass', () => {
    expect(issueStoreSessionQuerySchema.validateSync({ ...base, claimed: '5' }).claimed).toBe(5)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: '1' })).toBe(true)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: '1000' })).toBe(true)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: '0' })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: '1001' })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: '1.5' })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: 'x' })).toBe(false)
    expect(valid(issueStoreSessionQuerySchema, { ...base, claimed: '-3' })).toBe(false)
  })
})

describe('issueStoreSessionQuerySchema - choose', () => {
  const base = { host: 'test.localhost:3000', sh: VALID_SH, next: '/es/s/test' }

  it("accepts '1' and keeps it", () => {
    expect(issueStoreSessionQuerySchema.validateSync({ ...base, choose: '1' }).choose).toBe('1')
  })

  it('is optional', () => {
    expect(valid(issueStoreSessionQuerySchema, base)).toBe(true)
    expect(issueStoreSessionQuerySchema.validateSync(base).choose).toBeUndefined()
  })

  it.each(['0', '2', '', 'true', '01', 'yes'])('rejects %p', (choose) => {
    expect(valid(issueStoreSessionQuerySchema, { ...base, choose })).toBe(false)
  })
})

describe('completeStoreSessionQuerySchema - exactly one of code or error', () => {
  it('code alone is valid', () => {
    expect(valid(completeStoreSessionQuerySchema, { code: 'v1.abc' })).toBe(true)
  })

  it.each([...STORE_SESSION_NOTICES])('error=%s alone is valid', (error) => {
    expect(valid(completeStoreSessionQuerySchema, { error })).toBe(true)
  })

  it('code and error together are invalid', () => {
    expect(valid(completeStoreSessionQuerySchema, { code: 'v1.abc', error: 'store_session_failed' })).toBe(false)
  })

  it('neither is invalid (empty object, empty strings, undefined)', () => {
    expect(valid(completeStoreSessionQuerySchema, {})).toBe(false)
    expect(valid(completeStoreSessionQuerySchema, { code: '' })).toBe(false)
    expect(valid(completeStoreSessionQuerySchema, { code: '', error: '' })).toBe(false)
    expect(valid(completeStoreSessionQuerySchema, { code: undefined, error: undefined })).toBe(false)
  })

  it('an unknown error value is invalid', () => {
    expect(valid(completeStoreSessionQuerySchema, { error: 'boom' })).toBe(false)
    expect(valid(completeStoreSessionQuerySchema, { error: 'STORE_SESSION_FAILED' })).toBe(false)
  })

  it('a code of 4096 characters passes and 4097 does not', () => {
    expect(valid(completeStoreSessionQuerySchema, { code: 'a'.repeat(4096) })).toBe(true)
    expect(valid(completeStoreSessionQuerySchema, { code: 'a'.repeat(4097) })).toBe(false)
  })
})
