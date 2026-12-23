/**
 * Withdrawal request utils: the code and the "late" flag.
 */

import { describe, expect, it } from 'bun:test'

import {
  WITHDRAWAL_CODE_ALPHABET,
  WITHDRAWAL_CODE_LENGTH,
  WITHDRAWAL_CODE_PREFIX,
} from '@/features/withdrawal-requests/constants/withdrawal-request.constants'
import { generateWithdrawalCode } from '@/features/withdrawal-requests/utils/generate-withdrawal-code'
import { isOrderEmailMatch } from '@/features/withdrawal-requests/utils/is-order-email-match'
import { isWithdrawalLate } from '@/features/withdrawal-requests/utils/is-withdrawal-late'

describe('generateWithdrawalCode', () => {
  it('has the prefix and the expected length', () => {
    const code = generateWithdrawalCode()
    expect(code.startsWith(WITHDRAWAL_CODE_PREFIX)).toBe(true)
    expect(code.length).toBe(WITHDRAWAL_CODE_PREFIX.length + WITHDRAWAL_CODE_LENGTH)
  })

  it('only uses characters from the alphabet (no look-alikes)', () => {
    for (let i = 0; i < 500; i++) {
      const suffix = generateWithdrawalCode().slice(WITHDRAWAL_CODE_PREFIX.length)
      for (const char of suffix) expect(WITHDRAWAL_CODE_ALPHABET.includes(char)).toBe(true)
    }
    expect(WITHDRAWAL_CODE_ALPHABET).not.toMatch(/[01OIL]/)
  })

  it('does not repeat in 1000 runs', () => {
    const codes = new Set(Array.from({ length: 1000 }, () => generateWithdrawalCode()))
    expect(codes.size).toBe(1000)
  })
})

describe('isWithdrawalLate', () => {
  const now = new Date('2026-11-25T12:00:00.000Z')
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)

  it('is not late at 9 or 10 days', () => {
    expect(isWithdrawalLate(daysAgo(9), now)).toBe(false)
    expect(isWithdrawalLate(daysAgo(10), now)).toBe(false)
  })

  it('is late after 10 days', () => {
    expect(isWithdrawalLate(daysAgo(11), now)).toBe(true)
  })

  it('is not late when there is no reference date', () => {
    expect(isWithdrawalLate(null, now)).toBe(false)
  })
})

describe('isOrderEmailMatch', () => {
  it('matches ignoring case and spaces', () => {
    expect(isOrderEmailMatch(' Ana@Mail.com ', 'ana@mail.com')).toBe(true)
  })

  it('does not match another email', () => {
    expect(isOrderEmailMatch('otra@mail.com', 'ana@mail.com')).toBe(false)
  })

  it('never matches an order without an email', () => {
    expect(isOrderEmailMatch(null, 'ana@mail.com')).toBe(false)
  })
})
