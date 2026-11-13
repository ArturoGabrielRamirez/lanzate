/**
 * getOrderDetailCashContextData — which cash queries it makes (cash registers
 * stage 11, spec §6.2; "Lo que cambió al implementar", etapa 11)
 *
 * With a fake `prisma` that records every call (no database):
 * - Outside the release flag, with no payment of a shift: no query to
 *   `storeCashSettings`, `cashShift` or `user` (a real store pays nothing).
 * - With the flag and "Sin cajas": reads the mode but never looks for the
 *   viewer's open shift.
 * - With the flag and "Opcional": looks for the viewer's own open shift in
 *   this store.
 * - A payment with a shift: the shifts are read whatever the mode (R6), always
 *   filtered by this store, and the cashiers only once each; an anonymized
 *   cashier comes back without a name; a shift the query does not return
 *   (another store's) is not in `paymentShifts`.
 *
 * The real filter against rows of another store is in
 * `__tests__/features/cash-registers/order-detail-cash-context.dbtest.ts`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants'

interface Call {
  model: string
  method: string
  args: Record<string, unknown> | undefined
}

const calls: Call[] = []

interface FakeData {
  payments: { id: string; cashShiftId: string | null }[]
  settingsMode: 'DISABLED' | 'OPTIONAL' | 'REQUIRED' | null
  openShift: { id: string; register: { name: string } } | null
  shifts: { id: string; status: string; openedAt: Date; openedByUserId: string; register: { name: string } }[]
  users: { id: string; displayName: string | null; username: string; isAnonymized: boolean }[]
}

let data: FakeData

function record(model: string, method: string, answer: (args: Record<string, unknown> | undefined) => unknown) {
  return (args?: Record<string, unknown>) => {
    calls.push({ model, method, args })
    return Promise.resolve(answer(args))
  }
}

const fakePrisma = {
  order: {
    findUnique: record('order', 'findUnique', () => ({ id: 'order-1', payments: data.payments.map((p) => ({ ...p, refunds: [] })) })),
  },
  storeCashSettings: {
    findUnique: record('storeCashSettings', 'findUnique', () =>
      data.settingsMode === null
        ? null
        : { mode: data.settingsMode, closeTolerance: { toNumber: () => 0 }, blindClose: true, largeExpenseThreshold: null },
    ),
  },
  cashShift: {
    findFirst: record('cashShift', 'findFirst', () => data.openShift),
    findMany: record('cashShift', 'findMany', () => data.shifts),
  },
  user: {
    findMany: record('user', 'findMany', () => data.users),
  },
}

mock.module('@/lib/prisma', () => ({ prisma: fakePrisma }))

const FLAG_STORE = CASH_REGISTERS_PREVIEW_STORE_IDS[0]
const REAL_STORE = 'some-real-store-outside-the-flag'
const VIEWER = 'user-viewer'

const cashCalls = () => calls.filter((call) => call.model !== 'order')

async function load(storeId: string, orderId = `order-${Math.random()}`) {
  const { getOrderDetailCashContextData } = await import('@/features/sales/data/get-order-detail.data')
  return getOrderDetailCashContextData(orderId, storeId, VIEWER)
}

beforeEach(() => {
  calls.length = 0
  data = {
    payments: [{ id: 'p1', cashShiftId: null }, { id: 'p2', cashShiftId: null }],
    settingsMode: 'OPTIONAL',
    openShift: null,
    shifts: [],
    users: [],
  }
})

describe('outside the release flag', () => {
  it('no payment with a shift: zero cash queries and "Sin cajas", even if the row says OPTIONAL', async () => {
    const result = await load(REAL_STORE)

    expect(cashCalls()).toEqual([])
    expect(result).toEqual({ mode: 'DISABLED', openShift: null, paymentShifts: {} })
  })

  it('an order with no payments: zero cash queries', async () => {
    data.payments = []
    expect(await load(REAL_STORE)).toEqual({ mode: 'DISABLED', openShift: null, paymentShifts: {} })
    expect(cashCalls()).toEqual([])
  })
})

describe('with the flag', () => {
  it('"Sin cajas": reads the mode and never looks for the open shift', async () => {
    data.settingsMode = 'DISABLED'
    data.openShift = { id: 'should-not-be-read', register: { name: 'Caja' } }

    const result = await load(FLAG_STORE)

    expect(result.mode).toBe('DISABLED')
    expect(result.openShift).toBeNull()
    expect(cashCalls().map((call) => `${call.model}.${call.method}`)).toEqual(['storeCashSettings.findUnique'])
  })

  it('no settings row: "Sin cajas" by default, no open-shift query', async () => {
    data.settingsMode = null
    const result = await load(FLAG_STORE)
    expect(result.mode).toBe('DISABLED')
    expect(cashCalls().some((call) => call.method === 'findFirst')).toBe(false)
  })

  it('"Opcional": looks for the viewer\'s own OPEN shift in this store and returns it', async () => {
    data.openShift = { id: 'shift-mine', register: { name: 'Caja principal' } }

    const result = await load(FLAG_STORE)

    expect(result).toEqual({ mode: 'OPTIONAL', openShift: { id: 'shift-mine', registerName: 'Caja principal' }, paymentShifts: {} })
    const findFirst = cashCalls().find((call) => call.method === 'findFirst')
    expect(findFirst?.args?.where).toEqual({ storeId: FLAG_STORE, openedByUserId: VIEWER, status: 'OPEN' })
    // No payment with a shift: no shift list and no cashiers
    expect(cashCalls().some((call) => call.model === 'cashShift' && call.method === 'findMany')).toBe(false)
    expect(cashCalls().some((call) => call.model === 'user')).toBe(false)
  })
})

describe('payments with a shift', () => {
  const OPENED_AT = new Date('2026-11-10T12:12:00.000Z')

  it('outside the flag the shifts are still read (R6), filtered by this store, without the mode or the open shift', async () => {
    data.payments = [{ id: 'p1', cashShiftId: 's1' }]
    data.shifts = [{ id: 's1', status: 'CLOSED', openedAt: OPENED_AT, openedByUserId: 'u-ana', register: { name: 'Caja principal' } }]
    data.users = [{ id: 'u-ana', displayName: 'Ana', username: 'ana', isAnonymized: false }]

    const result = await load(REAL_STORE)

    expect(result.mode).toBe('DISABLED')
    expect(cashCalls().map((call) => `${call.model}.${call.method}`)).toEqual(['cashShift.findMany', 'user.findMany'])
    expect(cashCalls()[0].args?.where).toEqual({ id: { in: ['s1'] }, storeId: REAL_STORE })
    expect(result.paymentShifts).toEqual({
      s1: { status: 'CLOSED', registerName: 'Caja principal', cashierName: 'Ana', openedAt: OPENED_AT.toISOString(), isViewerShift: false },
    })
  })

  it('each shift and each cashier is asked once, even with several payments; the viewer\'s shift is marked', async () => {
    data.payments = [
      { id: 'p1', cashShiftId: 's1' },
      { id: 'p2', cashShiftId: 's1' },
      { id: 'p3', cashShiftId: 's2' },
      { id: 'p4', cashShiftId: null },
    ]
    data.shifts = [
      { id: 's1', status: 'OPEN', openedAt: OPENED_AT, openedByUserId: VIEWER, register: { name: 'Caja 1' } },
      { id: 's2', status: 'CLOSED', openedAt: OPENED_AT, openedByUserId: VIEWER, register: { name: 'Caja 2' } },
    ]
    data.users = [{ id: VIEWER, displayName: null, username: 'viewer', isAnonymized: false }]

    const result = await load(FLAG_STORE)

    const shiftList = cashCalls().find((call) => call.model === 'cashShift' && call.method === 'findMany')
    expect(shiftList?.args?.where).toEqual({ id: { in: ['s1', 's2'] }, storeId: FLAG_STORE })
    const userList = cashCalls().find((call) => call.model === 'user')
    expect(userList?.args?.where).toEqual({ id: { in: [VIEWER] } })
    // No display name: the username
    expect(result.paymentShifts.s1).toMatchObject({ status: 'OPEN', registerName: 'Caja 1', cashierName: 'viewer', isViewerShift: true })
    expect(result.paymentShifts.s2).toMatchObject({ status: 'CLOSED', isViewerShift: true })
  })

  it('an anonymized cashier comes back without a name', async () => {
    data.payments = [{ id: 'p1', cashShiftId: 's1' }]
    data.shifts = [{ id: 's1', status: 'CLOSED', openedAt: OPENED_AT, openedByUserId: 'u-gone', register: { name: 'Caja principal' } }]
    data.users = [{ id: 'u-gone', displayName: 'Usuario eliminado', username: 'deleted-x', isAnonymized: true }]

    const result = await load(FLAG_STORE)
    expect(result.paymentShifts.s1.cashierName).toBeNull()
  })

  it('a shift the store-filtered query does not return (another store) is not in paymentShifts, and no cashier is asked', async () => {
    data.payments = [{ id: 'p1', cashShiftId: 's-foreign' }]
    data.shifts = []

    const result = await load(FLAG_STORE)

    expect(result.paymentShifts).toEqual({})
    expect(cashCalls().some((call) => call.model === 'user')).toBe(false)
  })
})
