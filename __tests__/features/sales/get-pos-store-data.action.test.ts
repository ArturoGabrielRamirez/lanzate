/**
 * getPosStoreDataAction Tests (POS fast load, stage 1, spec 4.2 and 9)
 *
 * Without a database: auth, the access guard and each data function are mocked; the
 * schema and `loadPosStoreSections` are real.
 * - Access: owner or employee with `can_create_orders`; without it the whole action fails
 *   (no parts, no reads). A Prisma error also fails it.
 * - `sections`: only the requested parts come back and only those are read; empty or unknown
 *   keys are rejected; default is all four.
 * - `localShiftReference`: null, absent, 'abc' and '' validate as null; a valid uuid is passed.
 * - `cashShift` only with cash registers available.
 * - Employee with `can_create_orders` gets `checkoutSettings`, with no `getCheckoutSettingsData` or upsert.
 * - A failed part does not fail the others.
 */

import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

const LOCAL_REF = '7d0c3d47-8a51-4f0b-9b8e-2f3a4b5c6d7e'
const STORE_ID = 'store-plain'

let accessError: Error | null = null

const requireAuth = mock(async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }))
const requireStoreAccessForAction = mock(async (storeId: string) => {
  if (accessError) throw accessError
  return { isOwner: false, permissions: { can_create_orders: true }, store: { id: storeId } }
})
const getPosStoreBranchesData = mock(async () => [{ id: 'branch-1', name: 'Main' }])
const findPosCheckoutSettingsData = mock(async (storeId: string) => ({ id: 's', storeId, fiadoEnabled: true }))
const getLastSaleNumberData = mock(async () => 7)
const getMyCashShiftService = mock(async (storeId: string, ..._rest: unknown[]) => ({ shift: null, storeId }))
const getCheckoutSettingsData = mock(async () => ({}))
const getPosPaymentMethodsSectionData = mock(async () => [{ method: 'CASH' }])
const upsert = mock(async () => ({}))

mock.module('@/features/auth/utils', () => ({ requireAuth }))
mock.module('@/features/stores/services/require-store-access.service', () => ({ requireStoreAccessForAction }))
mock.module('@/features/sales/data/get-pos-store-branches.data', () => ({ getPosStoreBranchesData }))
mock.module('@/features/sales/data/find-pos-checkout-settings.data', () => ({ findPosCheckoutSettingsData }))
mock.module('@/features/sales/data/get-last-sale-number.data', () => ({ getLastSaleNumberData }))
mock.module('@/features/cash-registers/services/get-my-cash-shift.service', () => ({ getMyCashShiftService }))
mock.module('@/features/stores/data/get-checkout-settings.data', () => ({ getCheckoutSettingsData }))
mock.module('@/features/sales/data/get-pos-payment-methods-section.data', () => ({ getPosPaymentMethodsSectionData }))
mock.module('@/lib/prisma', () => ({ prisma: { storeCheckoutSettings: { upsert } } }))

const { getPosStoreDataAction } = await import('@/features/sales/actions/get-pos-store-data.action')
const { SALE_SUCCESS_MESSAGES } = await import('@/features/sales/constants')

beforeEach(() => {
  accessError = null
  for (const fn of [
    requireAuth,
    requireStoreAccessForAction,
    getPosStoreBranchesData,
    findPosCheckoutSettingsData,
    getLastSaleNumberData,
    getMyCashShiftService,
    getCheckoutSettingsData,
    getPosPaymentMethodsSectionData,
    upsert,
  ]) {
    fn.mockClear()
  }
})

describe('getPosStoreDataAction: access', () => {
  it('happy path: checks can_create_orders, returns the four parts (cashShift absent for a store without cash registers)', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID })

    expect(result.hasError).toBe(false)
    expect(result.message).toBe(SALE_SUCCESS_MESSAGES.STORES_LOADED)
    expect(requireStoreAccessForAction).toHaveBeenCalledWith(STORE_ID, 'user-1', 'can_create_orders')
    expect(result.payload).toEqual({
      storeId: STORE_ID,
      branches: { ok: true, value: [{ id: 'branch-1', name: 'Main' }] },
      checkoutSettings: { ok: true, value: { id: 's', storeId: STORE_ID, fiadoEnabled: true } },
      nextSaleNumber: { ok: true, value: 7 },
    } as never)
  })

  for (const [label, message] of [
    ['no permission', STORE_ERROR_MESSAGES.NO_PERMISSION],
    ['disabled store', STORE_ERROR_MESSAGES.DISABLED],
    ['closed store', STORE_ERROR_MESSAGES.CLOSED],
    ['stranger / not found', STORE_ERROR_MESSAGES.NOT_FOUND],
  ] as const) {
    it(`${label}: the whole action fails and nothing is read`, async () => {
      accessError = new Error(message)

      const result = await getPosStoreDataAction({ storeId: STORE_ID })

      expect(result.hasError).toBe(true)
      expect(result.message).toBe(message)
      expect(result.payload).toBeNull()
      expect(getPosStoreBranchesData).not.toHaveBeenCalled()
      expect(findPosCheckoutSettingsData).not.toHaveBeenCalled()
      expect(getLastSaleNumberData).not.toHaveBeenCalled()
      expect(getMyCashShiftService).not.toHaveBeenCalled()
    })
  }

  it('a Prisma error in the access check fails the action', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    accessError = new Prisma.PrismaClientKnownRequestError('connection lost', { code: 'P1001', clientVersion: '7.2.0' })

    const result = await getPosStoreDataAction({ storeId: STORE_ID })
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(true)
    expect(result.payload).toBeNull()
  })

  it('without a session: error, no access check', async () => {
    requireAuth.mockImplementationOnce(async () => {
      throw new Error('errors.notAuthenticated')
    })
    const result = await getPosStoreDataAction({ storeId: STORE_ID })
    expect(result.hasError).toBe(true)
    expect(requireStoreAccessForAction).not.toHaveBeenCalled()
  })

  it('an empty storeId is rejected by validation before any access check', async () => {
    const result = await getPosStoreDataAction({ storeId: '' })
    expect(result.hasError).toBe(true)
    expect(requireStoreAccessForAction).not.toHaveBeenCalled()
  })
})

describe('getPosStoreDataAction: sections', () => {
  it('only the requested parts are returned and read', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['nextSaleNumber'] })

    expect(result.payload).toEqual({ storeId: STORE_ID, nextSaleNumber: { ok: true, value: 7 } })
    expect(getLastSaleNumberData).toHaveBeenCalledTimes(1)
    expect(getPosStoreBranchesData).not.toHaveBeenCalled()
    expect(findPosCheckoutSettingsData).not.toHaveBeenCalled()
  })

  it('branches only (the retry of the branches)', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['branches'] })
    expect(Object.keys(result.payload ?? {}).sort()).toEqual(['branches', 'storeId'])
  })

  it('an empty list or an unknown key is rejected', async () => {
    const empty = await getPosStoreDataAction({ storeId: STORE_ID, sections: [] })
    expect(empty.hasError).toBe(true)

    const unknown = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['orders' as never] })
    expect(unknown.hasError).toBe(true)
    expect(requireStoreAccessForAction).not.toHaveBeenCalled()
  })

  it('cashShift is asked for only if the store has cash registers available', async () => {
    const plain = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['cashShift'] })
    expect(plain.payload).toEqual({ storeId: STORE_ID })
    expect(getMyCashShiftService).not.toHaveBeenCalled()

    const available = await getPosStoreDataAction({ storeId: PREVIEW_STORE_ID_FOR_TESTS, sections: ['cashShift'] })
    expect(available.payload?.cashShift).toMatchObject({ ok: true, askedReference: null })
    expect(getMyCashShiftService).toHaveBeenCalledTimes(1)
  })

  it('an employee with can_create_orders gets checkoutSettings; no getCheckoutSettingsData, no upsert', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['checkoutSettings'] })

    expect(result.payload?.checkoutSettings).toEqual({
      ok: true,
      value: { id: 's', storeId: STORE_ID, fiadoEnabled: true },
    } as never)
    expect(getCheckoutSettingsData).not.toHaveBeenCalled()
    expect(upsert).not.toHaveBeenCalled()
  })

  it('a failed part is { ok: false } and does not fail the others or the action', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    findPosCheckoutSettingsData.mockImplementationOnce(async () => {
      throw new Error('settings down')
    })

    const result = await getPosStoreDataAction({ storeId: STORE_ID })
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(false)
    expect(result.payload?.checkoutSettings).toEqual({ ok: false })
    expect(result.payload?.branches).toMatchObject({ ok: true })
    expect(result.payload?.nextSaleNumber).toEqual({ ok: true, value: 7 })
  })
})

describe('getPosStoreDataAction: localShiftReference', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['null', { localShiftReference: null }],
    ['absent', {}],
    ["'abc'", { localShiftReference: 'abc' }],
    ["''", { localShiftReference: '' }],
  ]

  for (const [label, extra] of cases) {
    it(`${label} passes validation as null`, async () => {
      const result = await getPosStoreDataAction({ storeId: PREVIEW_STORE_ID_FOR_TESTS, ...extra })

      expect(result.hasError).toBe(false)
      expect(getMyCashShiftService.mock.calls[0][3]).toBeNull()
      expect(result.payload?.cashShift).toMatchObject({ ok: true, askedReference: null })
    })
  }

  it('a valid uuid is passed to the cash shift and echoed as askedReference', async () => {
    const result = await getPosStoreDataAction({ storeId: PREVIEW_STORE_ID_FOR_TESTS, localShiftReference: LOCAL_REF })

    expect(getMyCashShiftService.mock.calls[0][3]).toBe(LOCAL_REF)
    expect(result.payload?.cashShift).toMatchObject({ ok: true, askedReference: LOCAL_REF })
  })
})
