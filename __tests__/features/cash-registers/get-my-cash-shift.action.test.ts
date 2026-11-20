/**
 * getMyCashShiftAction — the `isOwner` field (cash registers stage 9, spec §4.4, §6.1)
 *
 * Without a database: auth, the store access guard, the shift summary and
 * prisma are mocked. The POS blocks a sale without a shift in "Obligatorio"
 * for everyone but the owner, so the answer must say who the owner is, taken
 * from the access context (never from the client):
 * - the owner: `isOwner`, `canOperate` and `isSupervisor` all true;
 * - a supervisor who is not the owner: `isOwner` false;
 * - an employee without "Operar caja": `isOwner` and `canOperate` false.
 *
 * Stage 19 (review 2, finding 1): with a valid `localClientReferenceId` the
 * answer carries `localShiftClosed` (read for THIS user and store); without
 * one, or with one that is not a UUID, the field is not sent and nothing is
 * read. Whose shift it is (own vs. another user or store) is decided by the
 * data function, tested against the database in `offline-shifts.dbtest.ts`.
 */

import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag'

const STORE_ID = PREVIEW_STORE_ID_FOR_TESTS // inside the release flag (lo-de-mauri)

let isOwner = false
let permissions: Record<string, boolean> = {}
let closeTolerance = new Prisma.Decimal(0)

mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }),
}))
mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: async () => ({
    isOwner,
    permissions: {
      can_operate_cash_register: false,
      can_record_cash_movements: false,
      can_supervise_cash_registers: false,
      ...permissions,
    },
  }),
}))
mock.module('@/features/cash-registers/data/get-cash-shift-summary.data', () => ({
  getCashShiftSummaryData: async () => null,
}))
mock.module('@/lib/prisma', () => ({
  prisma: {
    storeCashSettings: {
      findUnique: async () => ({ mode: 'REQUIRED', closeTolerance, blindClose: false, largeExpenseThreshold: null }),
    },
  },
}))

let localShiftClosedAnswer = false
const isOwnCashShiftClosedByReferenceData = mock(async () => localShiftClosedAnswer)
mock.module('@/features/cash-registers/data/is-own-cash-shift-closed-by-reference.data', () => ({
  isOwnCashShiftClosedByReferenceData,
}))

const LOCAL_REF = '7d0c3d47-8a51-4f0b-9b8e-2f3a4b5c6d7e'

const { getMyCashShiftAction } = await import('@/features/cash-registers/actions/get-my-cash-shift.action')

beforeEach(() => {
  isOwner = false
  permissions = {}
  closeTolerance = new Prisma.Decimal(0)
  localShiftClosedAnswer = false
  isOwnCashShiftClosedByReferenceData.mockClear()
})

describe('getMyCashShiftAction isOwner', () => {
  it('the owner: isOwner, canOperate and isSupervisor', async () => {
    isOwner = true
    const result = await getMyCashShiftAction(STORE_ID)
    expect(result.hasError).toBe(false)
    expect(result.payload).toMatchObject({ isOwner: true, canOperate: true, isSupervisor: true, shift: null })
    expect(result.payload?.settings.mode).toBe('REQUIRED')
  })

  it('a supervisor who is not the owner is not the owner', async () => {
    permissions = { can_supervise_cash_registers: true, can_operate_cash_register: true }
    const result = await getMyCashShiftAction(STORE_ID)
    expect(result.payload).toMatchObject({ isOwner: false, canOperate: true, isSupervisor: true })
  })

  it('an employee without "Operar caja"', async () => {
    const result = await getMyCashShiftAction(STORE_ID)
    expect(result.payload).toMatchObject({ isOwner: false, canOperate: false, isSupervisor: false })
  })
})

describe('getMyCashShiftAction: closeTolerance and canRecordMovements (stage 10)', () => {
  it('sends the store tolerance as a number, also to an employee who does not supervise (it is not a sum)', async () => {
    closeTolerance = new Prisma.Decimal(500)
    permissions = { can_operate_cash_register: true }
    const result = await getMyCashShiftAction(STORE_ID)
    expect(result.payload?.settings.closeTolerance).toBe(500)
    expect(typeof result.payload?.settings.closeTolerance).toBe('number')
  })

  it('canRecordMovements: true with "Registrar movimientos", false without it', async () => {
    permissions = { can_operate_cash_register: true, can_record_cash_movements: true }
    expect((await getMyCashShiftAction(STORE_ID)).payload?.canRecordMovements).toBe(true)

    permissions = { can_operate_cash_register: true }
    expect((await getMyCashShiftAction(STORE_ID)).payload?.canRecordMovements).toBe(false)
  })

  it('the owner always records movements', async () => {
    isOwner = true
    expect((await getMyCashShiftAction(STORE_ID)).payload?.canRecordMovements).toBe(true)
  })
})

describe('getMyCashShiftAction: localShiftClosed (stage 19, review 2 finding 1)', () => {
  it('without a reference the answer is the same as before: no field, nothing read', async () => {
    const result = await getMyCashShiftAction(STORE_ID)
    expect(result.hasError).toBe(false)
    expect(result.payload).not.toHaveProperty('localShiftClosed')
    expect(isOwnCashShiftClosedByReferenceData).not.toHaveBeenCalled()

    const withNull = await getMyCashShiftAction(STORE_ID, null)
    expect(withNull.payload).not.toHaveProperty('localShiftClosed')
    expect(isOwnCashShiftClosedByReferenceData).not.toHaveBeenCalled()
  })

  it('a reference that is not a UUID is ignored, not an error', async () => {
    const result = await getMyCashShiftAction(STORE_ID, 'not-a-uuid')
    expect(result.hasError).toBe(false)
    expect(result.payload).not.toHaveProperty('localShiftClosed')
    expect(isOwnCashShiftClosedByReferenceData).not.toHaveBeenCalled()
  })

  it('a valid reference asks for THIS user at THIS store and answers what the data says', async () => {
    localShiftClosedAnswer = true
    const closed = await getMyCashShiftAction(STORE_ID, LOCAL_REF)
    expect(closed.payload?.localShiftClosed).toBe(true)
    expect(isOwnCashShiftClosedByReferenceData).toHaveBeenCalledWith(STORE_ID, 'user-1', LOCAL_REF)

    localShiftClosedAnswer = false
    const open = await getMyCashShiftAction(STORE_ID, LOCAL_REF)
    expect(open.payload?.localShiftClosed).toBe(false)
  })
})
