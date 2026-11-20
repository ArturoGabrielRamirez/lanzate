/**
 * getPosOrdersScopeData (cash registers stage 12, spec §6.1, S1, requirements §13.4)
 *
 * Which orders the POS's "últimas ventas" show, decided on the server from the
 * viewer's own open shift. Prisma is mocked:
 * - outside the release flag: "store", without a single query (every real store);
 * - "Sin cajas" (DISABLED), even with an open shift left in the table: "store";
 * - no open shift of this person: "store";
 * - an open shift: "shift", with `cashierUserId` = whoever asks and the
 *   shift's `openedAt`; the shift is looked up by store + this person + OPEN.
 */

import { CashRegisterMode, CashShiftStatus, Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { CASH_REGISTERS_PREVIEW_STORE_IDS } from '@/features/cash-registers/constants/cash-registers-release.constants'

const PREVIEW_STORE = CASH_REGISTERS_PREVIEW_STORE_IDS[0]
const REAL_STORE = 'some-real-store-id'
const OPENED_AT = new Date('2026-11-14T12:00:00Z')

let settingsRow: { mode: CashRegisterMode } | null = { mode: CashRegisterMode.OPTIONAL }
let openShift: { id: string; openedAt: Date } | null = null
const settingsCalls: unknown[] = []
const shiftCalls: Array<{ where: Record<string, unknown> }> = []

mock.module('@/lib/prisma', () => ({
  prisma: {
    storeCashSettings: {
      findUnique: async (args: unknown) => {
        settingsCalls.push(args)
        return settingsRow && {
          mode: settingsRow.mode,
          closeTolerance: new Prisma.Decimal(0),
          blindClose: true,
          largeExpenseThreshold: null,
        }
      },
    },
    cashShift: {
      findFirst: async (args: { where: Record<string, unknown> }) => {
        shiftCalls.push(args)
        return openShift
      },
    },
  },
}))

// Loaded after the Prisma mock above
const { getPosOrdersScopeData } = await import('@/features/cash-registers/data/get-pos-orders-scope.data')

beforeEach(() => {
  settingsRow = { mode: CashRegisterMode.OPTIONAL }
  openShift = null
  settingsCalls.length = 0
  shiftCalls.length = 0
})

describe('getPosOrdersScopeData', () => {
  it('outside the release flag answers "store" without any query, even with an open shift in the table', async () => {
    openShift = { id: 'shift-1', openedAt: OPENED_AT }

    const scope = await getPosOrdersScopeData(REAL_STORE, 'user-1')

    expect(scope).toEqual({ kind: 'store' })
    expect(settingsCalls).toHaveLength(0)
    expect(shiftCalls).toHaveLength(0)
  })

  it('"Sin cajas" answers "store", even if an old shift is still open', async () => {
    settingsRow = { mode: CashRegisterMode.DISABLED }
    openShift = { id: 'old-shift', openedAt: OPENED_AT }

    expect(await getPosOrdersScopeData(PREVIEW_STORE, 'user-1')).toEqual({ kind: 'store' })
  })

  it('no settings row (defaults: DISABLED) answers "store"', async () => {
    settingsRow = null
    openShift = { id: 'shift-1', openedAt: OPENED_AT }

    expect(await getPosOrdersScopeData(PREVIEW_STORE, 'user-1')).toEqual({ kind: 'store' })
  })

  it('without an open shift of this person answers "store"', async () => {
    settingsRow = { mode: CashRegisterMode.REQUIRED }

    expect(await getPosOrdersScopeData(PREVIEW_STORE, 'user-1')).toEqual({ kind: 'store' })
  })

  it('with an open shift answers "shift", with the viewer as the cashier', async () => {
    openShift = { id: 'shift-1', openedAt: OPENED_AT }

    const scope = await getPosOrdersScopeData(PREVIEW_STORE, 'user-1')

    expect(scope).toEqual({ kind: 'shift', shiftId: 'shift-1', cashierUserId: 'user-1', openedAt: OPENED_AT })
  })

  it('looks the shift up by this store, this person and OPEN — never another person\'s shift', async () => {
    await getPosOrdersScopeData(PREVIEW_STORE, 'user-7')

    expect(shiftCalls).toHaveLength(1)
    expect(shiftCalls[0].where).toEqual({ storeId: PREVIEW_STORE, openedByUserId: 'user-7', status: CashShiftStatus.OPEN })
  })
})
