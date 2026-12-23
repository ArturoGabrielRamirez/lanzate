/**
 * The pure helpers of the withdrawal requests panel: URL params, the 24 h flag,
 * how a request relates to its order, and who can handle them.
 */

import { describe, expect, it } from 'bun:test'

import { WITHDRAWAL_LIST_PAGE_SIZE } from '@/features/withdrawal-requests/constants/withdrawal-admin.constants'
import { canManageWithdrawals } from '@/features/withdrawal-requests/utils/can-manage-withdrawals'
import { getWithdrawalLinkKind } from '@/features/withdrawal-requests/utils/get-withdrawal-link-kind'
import { isWithdrawalUnanswered } from '@/features/withdrawal-requests/utils/is-withdrawal-unanswered'
import { parseWithdrawalListParams } from '@/features/withdrawal-requests/utils/parse-withdrawal-list-params'

describe('parseWithdrawalListParams', () => {
  it('uses the defaults for an empty URL', () => {
    expect(parseWithdrawalListParams({})).toEqual({ scope: 'all', page: 1, pageSize: WITHDRAWAL_LIST_PAGE_SIZE })
  })

  it('reads a valid scope, page and page size', () => {
    expect(parseWithdrawalListParams({ scope: 'unlinked', page: '3', pageSize: '50' })).toEqual({ scope: 'unlinked', page: 3, pageSize: 50 })
  })

  it('falls back for an unknown scope or a bad number', () => {
    expect(parseWithdrawalListParams({ scope: 'todo', page: '-4', pageSize: 'abc' })).toEqual({
      scope: 'all',
      page: 1,
      pageSize: WITHDRAWAL_LIST_PAGE_SIZE,
    })
  })

  it('only accepts the page sizes the footer offers', () => {
    expect(parseWithdrawalListParams({ pageSize: '100' }).pageSize).toBe(100)
    expect(parseWithdrawalListParams({ pageSize: '100000' }).pageSize).toBe(WITHDRAWAL_LIST_PAGE_SIZE)
    expect(parseWithdrawalListParams({ pageSize: '5' }).pageSize).toBe(WITHDRAWAL_LIST_PAGE_SIZE)
  })

  it('takes the first value when a param repeats', () => {
    expect(parseWithdrawalListParams({ scope: ['linked', 'unlinked'] }).scope).toBe('linked')
  })
})

describe('isWithdrawalUnanswered', () => {
  const now = new Date('2026-11-25T12:00:00.000Z')
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60 * 1000)

  it('is not flagged within 24 hours', () => {
    expect(isWithdrawalUnanswered('RECEIVED', hoursAgo(23), now)).toBe(false)
    expect(isWithdrawalUnanswered('RECEIVED', hoursAgo(24), now)).toBe(false)
  })

  it('is flagged after 24 hours while still received', () => {
    expect(isWithdrawalUnanswered('RECEIVED', hoursAgo(25), now)).toBe(true)
  })

  it('is never flagged once the store took it', () => {
    expect(isWithdrawalUnanswered('IN_PROGRESS', hoursAgo(100), now)).toBe(false)
    expect(isWithdrawalUnanswered('RESOLVED', hoursAgo(100), now)).toBe(false)
    expect(isWithdrawalUnanswered('REJECTED', hoursAgo(100), now)).toBe(false)
  })
})

describe('getWithdrawalLinkKind', () => {
  it('is NONE without an order', () => {
    expect(getWithdrawalLinkKind(null, null, 'ana@mail.com')).toBe('NONE')
  })

  it('is VERIFIED when the order carries the same email', () => {
    expect(getWithdrawalLinkKind('order-1', 'ANA@mail.com', 'ana@mail.com')).toBe('VERIFIED')
  })

  it('is EMAIL_MISMATCH when the order has another email or none', () => {
    expect(getWithdrawalLinkKind('order-1', 'otra@mail.com', 'ana@mail.com')).toBe('EMAIL_MISMATCH')
    expect(getWithdrawalLinkKind('order-1', null, 'ana@mail.com')).toBe('EMAIL_MISMATCH')
  })
})

describe('canManageWithdrawals', () => {
  it('lets the owner in, who has no permissions row', () => {
    expect(canManageWithdrawals({ isOwner: true, permissions: null })).toBe(true)
  })

  it('lets an employee who can update orders in', () => {
    expect(canManageWithdrawals({ isOwner: false, permissions: { can_update_orders: true } })).toBe(true)
  })

  it('keeps out an employee who cannot', () => {
    expect(canManageWithdrawals({ isOwner: false, permissions: { can_update_orders: false } })).toBe(false)
    expect(canManageWithdrawals({ isOwner: false, permissions: {} })).toBe(false)
    expect(canManageWithdrawals({ isOwner: false, permissions: null })).toBe(false)
  })
})
