/**
 * Order detail cash rules (cash registers stage 11, spec §4.9, §4.10, §6.2)
 *
 * The pure rules the order detail uses to hide and explain what the server
 * decides anyway (`features/sales/utils/order-detail-cash.ts`):
 * - showsCashRegisters: the payment's cash line and the refund's money source
 *   only with a mode other than "Sin cajas".
 * - getPaymentShiftAccess (R6): open shift → its cashier or a supervisor;
 *   closed or CONFLICT → only a supervisor, with the closed shift for the
 *   reason and the warning; no shift or an unknown one → as before.
 * - isCounterCashBlocked (P3 (b)): only "Obligatorio", an employee, no shift.
 * - isCashDrawerSourceDisabled: no open shift and not the owner (also a
 *   supervisor who is not the owner, like the server).
 * - pickDefaultRefundCashSource: the drawer only with an open shift and cash.
 */

import { describe, expect, it } from 'bun:test'

import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants'
import type { OrderDetailCashContext, OrderDetailPaymentShift } from '@/features/sales/types/order-detail.types'
import {
  getPaymentShiftAccess,
  isCashDrawerSourceDisabled,
  isCounterCashBlocked,
  pickDefaultRefundCashSource,
  showsCashRegisters,
} from '@/features/sales/utils/order-detail-cash'

import type { CashShiftStatus } from '@prisma/client'

function shift(status: CashShiftStatus, isViewerShift = false): OrderDetailPaymentShift {
  return { status, registerName: 'Caja principal', cashierName: 'Ana', openedAt: '2026-11-10T12:12:00.000Z', isViewerShift }
}

function context(overrides: Partial<OrderDetailCashContext> = {}): OrderDetailCashContext {
  return { mode: 'OPTIONAL', openShift: null, paymentShifts: {}, isOwner: false, isSupervisor: false, ...overrides }
}

const OPEN_SHIFT = { id: 'shift-mine', registerName: 'Caja principal' }

describe('showsCashRegisters', () => {
  it('hidden only in "Sin cajas" (also the default context used when none is loaded)', () => {
    expect(showsCashRegisters(ORDER_DETAIL_NO_CASH_CONTEXT)).toBe(false)
    expect(showsCashRegisters(context({ mode: 'DISABLED' }))).toBe(false)
    expect(showsCashRegisters(context({ mode: 'OPTIONAL' }))).toBe(true)
    expect(showsCashRegisters(context({ mode: 'REQUIRED' }))).toBe(true)
  })
})

describe('getPaymentShiftAccess (R6)', () => {
  it('a payment without a shift goes on as before, whatever the viewer', () => {
    expect(getPaymentShiftAccess(null, context())).toEqual({ allowed: true, closedShift: null })
    expect(getPaymentShiftAccess(undefined, context())).toEqual({ allowed: true, closedShift: null })
  })

  it('a shift the context does not know (another store, not loaded) goes on as before', () => {
    expect(getPaymentShiftAccess('shift-unknown', context({ paymentShifts: { other: shift('CLOSED') } }))).toEqual({ allowed: true, closedShift: null })
  })

  it('open shift of someone else: not for another cashier, yes for a supervisor, no closed shift', () => {
    const paymentShifts = { s1: shift('OPEN', false) }
    expect(getPaymentShiftAccess('s1', context({ paymentShifts }))).toEqual({ allowed: false, closedShift: null })
    expect(getPaymentShiftAccess('s1', context({ paymentShifts, isSupervisor: true }))).toEqual({ allowed: true, closedShift: null })
  })

  it('open shift of the viewer: allowed without supervising', () => {
    expect(getPaymentShiftAccess('s1', context({ paymentShifts: { s1: shift('OPEN', true) } }))).toEqual({ allowed: true, closedShift: null })
  })

  for (const status of ['CLOSED', 'CONFLICT'] as const) {
    it(`${status} shift: only a supervisor, and the closed shift comes back for the reason (even for its own cashier)`, () => {
      const closed = shift(status, true)
      expect(getPaymentShiftAccess('s1', context({ paymentShifts: { s1: closed } }))).toEqual({ allowed: false, closedShift: closed })
      expect(getPaymentShiftAccess('s1', context({ paymentShifts: { s1: closed }, isSupervisor: true }))).toEqual({ allowed: true, closedShift: closed })
    })
  }

  it('also applies in "Sin cajas" when the payment has a shift (the server does not look at the mode)', () => {
    expect(getPaymentShiftAccess('s1', context({ mode: 'DISABLED', paymentShifts: { s1: shift('CLOSED') } })).allowed).toBe(false)
  })
})

describe('isCounterCashBlocked (P3 (b))', () => {
  it('REQUIRED + employee without a shift → blocked', () => {
    expect(isCounterCashBlocked(context({ mode: 'REQUIRED' }))).toBe(true)
  })

  it('REQUIRED + supervisor (not owner) without a shift → blocked, like the server', () => {
    expect(isCounterCashBlocked(context({ mode: 'REQUIRED', isSupervisor: true }))).toBe(true)
  })

  it('REQUIRED + owner without a shift, or employee with a shift → not blocked', () => {
    expect(isCounterCashBlocked(context({ mode: 'REQUIRED', isOwner: true, isSupervisor: true }))).toBe(false)
    expect(isCounterCashBlocked(context({ mode: 'REQUIRED', openShift: OPEN_SHIFT }))).toBe(false)
  })

  it('OPTIONAL or DISABLED without a shift → not blocked', () => {
    expect(isCounterCashBlocked(context({ mode: 'OPTIONAL' }))).toBe(false)
    expect(isCounterCashBlocked(context({ mode: 'DISABLED' }))).toBe(false)
  })
})

describe('isCashDrawerSourceDisabled', () => {
  it('no shift: disabled for an employee and for a supervisor who is not the owner; enabled for the owner', () => {
    expect(isCashDrawerSourceDisabled(context())).toBe(true)
    expect(isCashDrawerSourceDisabled(context({ isSupervisor: true }))).toBe(true)
    expect(isCashDrawerSourceDisabled(context({ isOwner: true, isSupervisor: true }))).toBe(false)
  })

  it('with an open shift: enabled', () => {
    expect(isCashDrawerSourceDisabled(context({ openShift: OPEN_SHIFT }))).toBe(false)
  })
})

describe('pickDefaultRefundCashSource', () => {
  it('open shift and cash → CASH_DRAWER', () => {
    expect(pickDefaultRefundCashSource(['CASH'], context({ openShift: OPEN_SHIFT }))).toBe('CASH_DRAWER')
    expect(pickDefaultRefundCashSource(['CARD', 'CASH'], context({ openShift: OPEN_SHIFT }))).toBe('CASH_DRAWER')
  })

  it('open shift and only card or transfer → OUTSIDE_DRAWER', () => {
    expect(pickDefaultRefundCashSource(['CARD'], context({ openShift: OPEN_SHIFT }))).toBe('OUTSIDE_DRAWER')
    expect(pickDefaultRefundCashSource(['TRANSFER', 'CARD'], context({ openShift: OPEN_SHIFT }))).toBe('OUTSIDE_DRAWER')
  })

  it('no shift and cash → OUTSIDE_DRAWER (also the owner)', () => {
    expect(pickDefaultRefundCashSource(['CASH'], context())).toBe('OUTSIDE_DRAWER')
    expect(pickDefaultRefundCashSource(['CASH'], context({ isOwner: true, isSupervisor: true }))).toBe('OUTSIDE_DRAWER')
  })

  it('nothing left to give back → OUTSIDE_DRAWER', () => {
    expect(pickDefaultRefundCashSource([], context({ openShift: OPEN_SHIFT }))).toBe('OUTSIDE_DRAWER')
  })
})
