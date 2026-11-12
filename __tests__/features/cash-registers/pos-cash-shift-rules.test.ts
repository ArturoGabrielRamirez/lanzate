/**
 * POS Cash Shift Rules Tests (cash registers stage 9, spec §6.1, R-12)
 *
 * Pure rules behind the POS with a cash shift:
 * - isCashShiftSaleBlocked: only "Obligatorio" + no shift + not the owner blocks
 *   the sale (supervisors too); an unknown answer never blocks.
 * - buildPosLastBranchKey / readRememberedPosBranchId / rememberPosBranchId: the
 *   remembered branch, per person and store, survives a storage that throws.
 * - pickPosBranch: shift → already selected → remembered → main → first; each
 *   candidate only counts if it is among the active branches (an archived
 *   remembered branch is dropped).
 * - resolvePosOrderErrorAction: CASH_SHIFT_CHANGED / CASH_SHIFT_OTHER_BRANCH
 *   reload the shift, CASH_SHIFT_REQUIRED opens the open-shift dialog.
 * - classifySyncError: no cash-register error sends a queued sale to review.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages'
import type { GetMyCashShiftResult } from '@/features/cash-registers/types/cash-registers.types'
import { isCashShiftSaleBlocked } from '@/features/cash-registers/utils/is-cash-shift-sale-blocked'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import type { PosBranch } from '@/features/sales/types/pos.types'
import { classifySyncError } from '@/features/sales/utils/classify-sync-error'
import {
  buildPosLastBranchKey,
  pickPosBranch,
  readRememberedPosBranchId,
  rememberPosBranchId,
} from '@/features/sales/utils/pos-branch-memory'
import { resolvePosOrderErrorAction } from '@/features/sales/utils/resolve-pos-order-error'

function shiftAnswer(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return {
    settings: { mode: 'REQUIRED', blindClose: false },
    shift: null,
    canOperate: true,
    isSupervisor: false,
    isOwner: false,
    ...overrides,
  }
}

const OPEN_SHIFT: NonNullable<GetMyCashShiftResult['shift']> = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-2', name: 'Norte' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 0,
  movements: [],
  pendingSupplierPayments: [],
}

function branch(id: string, overrides: Partial<PosBranch> = {}): PosBranch {
  return { id, name: id, isMain: false, supportsDelivery: false, supportsPickup: true, ...overrides }
}

describe('isCashShiftSaleBlocked', () => {
  it('never blocks with an unknown answer (null / undefined)', () => {
    expect(isCashShiftSaleBlocked(null)).toBe(false)
    expect(isCashShiftSaleBlocked(undefined)).toBe(false)
  })

  it('never blocks in "Sin cajas" or "Opcional", even without a shift', () => {
    expect(isCashShiftSaleBlocked(shiftAnswer({ settings: { mode: 'DISABLED', blindClose: false } }))).toBe(false)
    expect(isCashShiftSaleBlocked(shiftAnswer({ settings: { mode: 'OPTIONAL', blindClose: false } }))).toBe(false)
  })

  it('does not block "Obligatorio" with an open shift', () => {
    expect(isCashShiftSaleBlocked(shiftAnswer({ shift: OPEN_SHIFT }))).toBe(false)
  })

  it('does not block the owner in "Obligatorio" without a shift (only the owner sells "sin caja")', () => {
    expect(isCashShiftSaleBlocked(shiftAnswer({ isOwner: true }))).toBe(false)
  })

  it('blocks an employee in "Obligatorio" without a shift, with or without "Operar caja"', () => {
    expect(isCashShiftSaleBlocked(shiftAnswer())).toBe(true)
    expect(isCashShiftSaleBlocked(shiftAnswer({ canOperate: false }))).toBe(true)
  })

  it('blocks a supervisor who is not the owner', () => {
    expect(isCashShiftSaleBlocked(shiftAnswer({ isSupervisor: true }))).toBe(true)
  })
})

describe('remembered POS branch (localStorage)', () => {
  const originalStorage = Object.getOwnPropertyDescriptor(window, 'localStorage')

  afterEach(() => {
    if (originalStorage) Object.defineProperty(window, 'localStorage', originalStorage)
    window.localStorage.clear()
  })

  function throwingStorage() {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: () => ({
        getItem: () => { throw new Error('SecurityError') },
        setItem: () => { throw new Error('QuotaExceededError') },
      }),
    })
  }

  it('keys the branch by person and store', () => {
    expect(buildPosLastBranchKey('user-1', 'store-1')).toBe('pos:lastBranch:user-1:store-1')
    expect(buildPosLastBranchKey('user-2', 'store-1')).not.toBe(buildPosLastBranchKey('user-1', 'store-1'))
    expect(buildPosLastBranchKey('user-1', 'store-2')).not.toBe(buildPosLastBranchKey('user-1', 'store-1'))
  })

  it('writes and reads back under that key', () => {
    rememberPosBranchId('user-1', 'store-1', 'branch-2')
    expect(window.localStorage.getItem('pos:lastBranch:user-1:store-1')).toBe('branch-2')
    expect(readRememberedPosBranchId('user-1', 'store-1')).toBe('branch-2')
  })

  it('does not leak between people or stores', () => {
    rememberPosBranchId('user-1', 'store-1', 'branch-2')
    expect(readRememberedPosBranchId('user-2', 'store-1')).toBeNull()
    expect(readRememberedPosBranchId('user-1', 'store-2')).toBeNull()
  })

  it('without a person, neither reads nor writes', () => {
    rememberPosBranchId(null, 'store-1', 'branch-2')
    expect(window.localStorage.length).toBe(0)
    window.localStorage.setItem('pos:lastBranch:null:store-1', 'branch-2')
    expect(readRememberedPosBranchId(null, 'store-1')).toBeNull()
  })

  it('an empty stored value counts as nothing remembered', () => {
    window.localStorage.setItem(buildPosLastBranchKey('user-1', 'store-1'), '')
    expect(readRememberedPosBranchId('user-1', 'store-1')).toBeNull()
  })

  it('a storage that throws (private mode, full) reads null and the write is ignored', () => {
    // Something is saved, so null can only come from the throwing getItem
    window.localStorage.setItem(buildPosLastBranchKey('user-1', 'store-1'), 'branch-1')
    throwingStorage()
    expect(() => window.localStorage.getItem('x')).toThrow()
    expect(readRememberedPosBranchId('user-1', 'store-1')).toBeNull()
    expect(() => rememberPosBranchId('user-1', 'store-1', 'branch-2')).not.toThrow()
  })
})

describe('pickPosBranch', () => {
  const main = branch('main', { isMain: true })
  const north = branch('north')
  const south = branch('south')
  const branches = [north, main, south]

  it('1. the open shift\'s branch wins over everything', () => {
    expect(pickPosBranch({ branches, shiftBranchId: 'south', currentBranchId: 'north', rememberedBranchId: 'main' })).toBe(south)
  })

  it('2. without a shift, keeps the branch already selected on screen (remount)', () => {
    expect(pickPosBranch({ branches, shiftBranchId: null, currentBranchId: 'north', rememberedBranchId: 'south' })).toBe(north)
  })

  it('3. then the remembered branch', () => {
    expect(pickPosBranch({ branches, rememberedBranchId: 'south' })).toBe(south)
  })

  it('4. then the main branch, else the first', () => {
    expect(pickPosBranch({ branches })).toBe(main)
    expect(pickPosBranch({ branches: [north, south] })).toBe(north)
  })

  it('5. no branches: null', () => {
    expect(pickPosBranch({ branches: [], shiftBranchId: 'x', currentBranchId: 'y', rememberedBranchId: 'z' })).toBeNull()
  })

  it('drops a remembered branch that is no longer active (archived) and falls back to the main one', () => {
    expect(pickPosBranch({ branches, rememberedBranchId: 'archived' })).toBe(main)
  })

  it('skips a shift or current branch that is not among the active branches', () => {
    expect(pickPosBranch({ branches, shiftBranchId: 'gone', currentBranchId: 'gone-too', rememberedBranchId: 'south' })).toBe(south)
  })
})

describe('resolvePosOrderErrorAction with cash-register errors', () => {
  it('reloads the shift on CASH_SHIFT_CHANGED and CASH_SHIFT_OTHER_BRANCH', () => {
    for (const message of [CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED, CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH]) {
      expect(resolvePosOrderErrorAction(message)).toEqual({
        refreshPricing: false,
        reloadPaymentMethods: false,
        reloadCashShift: true,
        openCashShift: false,
      })
    }
  })

  it('opens the open-shift dialog on CASH_SHIFT_REQUIRED (and does not just reload)', () => {
    expect(resolvePosOrderErrorAction(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED)).toEqual({
      refreshPricing: false,
      reloadPaymentMethods: false,
      reloadCashShift: false,
      openCashShift: true,
    })
  })

  it('does nothing cash-related for SHIFT_REQUIRED_FOR_CASH (counter collection, not the POS), other errors or no message', () => {
    const none = { refreshPricing: false, reloadPaymentMethods: false, reloadCashShift: false, openCashShift: false }
    expect(resolvePosOrderErrorAction(CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH)).toEqual(none)
    expect(resolvePosOrderErrorAction(ORDER_ERROR_MESSAGES.NOT_FOUND)).toEqual(none)
    expect(resolvePosOrderErrorAction(null)).toEqual(none)
    expect(resolvePosOrderErrorAction(undefined)).toEqual(none)
  })
})

describe('classifySyncError with cash-register errors', () => {
  it('never sends a queued sale to review for a cash shift error (retries instead)', () => {
    for (const message of [
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_CHANGED,
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_OTHER_BRANCH,
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED,
      CASH_REGISTERS_ERROR_MESSAGES.SHIFT_REQUIRED_FOR_CASH,
    ]) {
      expect(classifySyncError({ kind: 'response', message })).toBe('retry')
    }
  })

  it('every errors.cashRegisters.* key is retried, none goes to review', () => {
    const keys = Object.values(CASH_REGISTERS_ERROR_MESSAGES).filter((key) => key.startsWith('errors.cashRegisters.'))
    expect(keys.length).toBeGreaterThan(10)
    for (const message of keys) {
      expect(classifySyncError({ kind: 'response', message })).toBe('retry')
    }
  })
})
