/**
 * getMyCashShiftService Tests (POS fast load, stage 1, spec 4.4)
 *
 * The body of getMyCashShiftAction, moved out so the POS startup reuses it with the access
 * context it already has. Without a database: the data functions are mocked.
 * - The service never checks the session or the store access (the caller did): it works
 *   from the context it receives.
 * - Same answer shape as the action: settings, shift, canOperate, canRecordMovements,
 *   isSupervisor, isOwner.
 * - `blindClose` hides the expected amount from a viewer who is not owner or supervisor.
 * - `localShiftClosed`: only with a valid uuid; null, undefined, '' and 'abc' send nothing and read nothing.
 * The action's own behavior stays covered by get-my-cash-shift.action.test.ts.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const STORE_ID = 'store-1'
const USER_ID = 'user-1'
const LOCAL_REF = '7d0c3d47-8a51-4f0b-9b8e-2f3a4b5c6d7e'

let settings = { mode: 'REQUIRED', closeTolerance: 250, blindClose: false }
let summary: Record<string, unknown> | null = null
let localShiftClosedAnswer = true

const getStoreCashSettingsData = mock(async (_db: unknown, _storeId: string) => settings)
const getCashShiftSummaryData = mock(async () => summary)
const isOwnCashShiftClosedByReferenceData = mock(async () => localShiftClosedAnswer)

mock.module('@/lib/prisma', () => ({ prisma: {} }))
mock.module('@/features/cash-registers/data/get-store-cash-settings.data', () => ({ getStoreCashSettingsData }))
mock.module('@/features/cash-registers/data/get-cash-shift-summary.data', () => ({ getCashShiftSummaryData }))
mock.module('@/features/cash-registers/data/is-own-cash-shift-closed-by-reference.data', () => ({
  isOwnCashShiftClosedByReferenceData,
}))

const { getMyCashShiftService } = await import('@/features/cash-registers/services/get-my-cash-shift.service')

function access(isOwner: boolean, permissions: Record<string, boolean> = {}) {
  return {
    isOwner,
    permissions: {
      can_operate_cash_register: false,
      can_record_cash_movements: false,
      can_supervise_cash_registers: false,
      ...permissions,
    },
    store: { id: STORE_ID },
  } as never
}

beforeEach(() => {
  settings = { mode: 'REQUIRED', closeTolerance: 250, blindClose: false }
  summary = null
  localShiftClosedAnswer = true
  getStoreCashSettingsData.mockClear()
  getCashShiftSummaryData.mockClear()
  isOwnCashShiftClosedByReferenceData.mockClear()
})

describe('getMyCashShiftService: answer from the received access context', () => {
  it('the owner: isOwner, canOperate, canRecordMovements and isSupervisor true; settings as numbers', async () => {
    const result = await getMyCashShiftService(STORE_ID, USER_ID, access(true))

    expect(result).toMatchObject({
      settings: { mode: 'REQUIRED', blindClose: false, closeTolerance: 250 },
      shift: null,
      canOperate: true,
      canRecordMovements: true,
      isSupervisor: true,
      isOwner: true,
    })
    expect(typeof result.settings.closeTolerance).toBe('number')
    expect(getCashShiftSummaryData).toHaveBeenCalledWith(STORE_ID, USER_ID)
  })

  it('an employee without "Operar caja": nothing allowed', async () => {
    const result = await getMyCashShiftService(STORE_ID, USER_ID, access(false))
    expect(result).toMatchObject({ isOwner: false, canOperate: false, canRecordMovements: false, isSupervisor: false })
  })

  it('an employee who operates and records movements, without supervising', async () => {
    const result = await getMyCashShiftService(
      STORE_ID,
      USER_ID,
      access(false, { can_operate_cash_register: true, can_record_cash_movements: true }),
    )
    expect(result).toMatchObject({ isOwner: false, canOperate: true, canRecordMovements: true, isSupervisor: false })
  })

  it('a supervisor who is not the owner is not the owner', async () => {
    const result = await getMyCashShiftService(
      STORE_ID,
      USER_ID,
      access(false, { can_supervise_cash_registers: true, can_operate_cash_register: true }),
    )
    expect(result).toMatchObject({ isOwner: false, isSupervisor: true, canOperate: true })
  })

  it('reads the settings of the given store with no session or access lookup of its own', async () => {
    await getMyCashShiftService(STORE_ID, USER_ID, access(true))
    expect(getStoreCashSettingsData.mock.calls[0][1]).toBe(STORE_ID)
  })
})

describe('getMyCashShiftService: blind close', () => {
  const openShift = {
    id: 'shift-1',
    expected: { otherMethods: [{ method: 'CARD', customKey: null, methodLabel: 'Tarjeta', mpVerified: false, amount: 900 }] },
    collectedByMethod: [{ method: 'CASH', amount: 100 }],
    movementsTotal: 50,
  }

  it('a cashier who is not owner or supervisor does not get the sums, only the paid methods', async () => {
    settings = { ...settings, blindClose: true }
    summary = openShift
    const result = await getMyCashShiftService(STORE_ID, USER_ID, access(false, { can_operate_cash_register: true }))

    expect(result.shift).not.toHaveProperty('expected')
    expect(result.shift).not.toHaveProperty('collectedByMethod')
    expect(result.shift).not.toHaveProperty('movementsTotal')
    expect(result.shift).toMatchObject({
      paidMethods: [{ method: 'CARD', customKey: null, methodLabel: 'Tarjeta', mpVerified: false }],
    })
  })

  it('a supervisor and the owner see everything', async () => {
    settings = { ...settings, blindClose: true }
    summary = openShift
    const supervisor = await getMyCashShiftService(STORE_ID, USER_ID, access(false, { can_supervise_cash_registers: true }))
    const owner = await getMyCashShiftService(STORE_ID, USER_ID, access(true))
    expect(supervisor.shift).toHaveProperty('expected')
    expect(owner.shift).toHaveProperty('movementsTotal')
  })

  it('without blind close a cashier sees the sums', async () => {
    summary = openShift
    const result = await getMyCashShiftService(STORE_ID, USER_ID, access(false, { can_operate_cash_register: true }))
    expect(result.shift).toHaveProperty('expected')
  })
})

describe('getMyCashShiftService: localShiftClosed', () => {
  for (const [label, reference] of [
    ['undefined', undefined],
    ['null', null],
    ["''", ''],
    ["'abc'", 'abc'],
  ] as const) {
    it(`${label}: no field and nothing is read`, async () => {
      const result = await getMyCashShiftService(STORE_ID, USER_ID, access(true), reference)
      expect(result).not.toHaveProperty('localShiftClosed')
      expect(isOwnCashShiftClosedByReferenceData).not.toHaveBeenCalled()
    })
  }

  it('a valid uuid asks for THIS user at THIS store and returns what the data says', async () => {
    localShiftClosedAnswer = true
    const closed = await getMyCashShiftService(STORE_ID, USER_ID, access(true), LOCAL_REF)
    expect(closed.localShiftClosed).toBe(true)
    expect(isOwnCashShiftClosedByReferenceData).toHaveBeenCalledWith(STORE_ID, USER_ID, LOCAL_REF)

    localShiftClosedAnswer = false
    const open = await getMyCashShiftService(STORE_ID, USER_ID, access(true), LOCAL_REF)
    expect(open.localShiftClosed).toBe(false)
  })
})
