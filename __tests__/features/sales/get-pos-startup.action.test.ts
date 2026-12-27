/**
 * getPosStartupAction Tests (POS fast load, stage 1, spec 4.1 and 9)
 *
 * Without a database: auth, the POS store list, the access guard and each data
 * function are mocked; the schema, the startup service and `loadPosStoreSections` are real.
 * - Happy path: the remembered store, else the first; all four parts come back.
 * - Employee whose remembered store is disabled: the next store with access is used.
 * - Every store refuses access: `dataError: true` and `data: null`.
 * - A Prisma failure (not an access error) in the access check fails the whole action.
 * - `localShiftReference`: null, absent, 'abc' and '' validate as null and the remembered store
 *   is still used; a valid uuid is only used for the remembered store.
 * - Employee with `can_create_orders`: gets `checkoutSettings` without any write.
 * - `cashShift` only when cash registers are available for the store used.
 * - A failed part does not take down the others.
 */

import { Prisma } from '@prisma/client'
import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'

import { PREVIEW_STORE_ID_FOR_TESTS } from '@/__tests__/helpers/cash-release-flag'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

const LOCAL_REF = '7d0c3d47-8a51-4f0b-9b8e-2f3a4b5c6d7e'
const OTHER_STORE_ID = 'store-other'
const THIRD_STORE_ID = 'store-third'

let stores: Array<{ id: string; name: string }> = []
// storeId -> error to throw from the access guard (absent = access granted)
let accessErrors: Record<string, Error> = {}

const requireAuth = mock(async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }))
const getUserPosStoresService = mock(async () => stores)
const requireStoreAccessForAction = mock(async (storeId: string) => {
  const error = accessErrors[storeId]
  if (error) throw error
  return { isOwner: false, permissions: { can_create_orders: true }, store: { id: storeId } }
})
const getPosStoreBranchesData = mock(async (storeId: string) => [{ id: `branch-${storeId}`, name: 'Main' }])
const findPosCheckoutSettingsData = mock(async (storeId: string) => ({ id: 's', storeId, fiadoEnabled: true }))
const getLastSaleNumberData = mock(async () => 42)
const getMyCashShiftService = mock(async (storeId: string, ..._rest: unknown[]) => ({ shift: null, storeId }))
const getCheckoutSettingsData = mock(async () => ({}))
const getPosPaymentMethodsSectionData = mock(async () => [{ method: 'CASH' }])
const upsert = mock(async () => ({}))

mock.module('@/features/auth/utils', () => ({ requireAuth }))
mock.module('@/features/stores/services/get-user-pos-stores.service', () => ({ getUserPosStoresService }))
mock.module('@/features/stores/services/require-store-access.service', () => ({ requireStoreAccessForAction }))
mock.module('@/features/sales/data/get-pos-store-branches.data', () => ({ getPosStoreBranchesData }))
mock.module('@/features/sales/data/find-pos-checkout-settings.data', () => ({ findPosCheckoutSettingsData }))
mock.module('@/features/sales/data/get-last-sale-number.data', () => ({ getLastSaleNumberData }))
mock.module('@/features/cash-registers/services/get-my-cash-shift.service', () => ({ getMyCashShiftService }))
mock.module('@/features/stores/data/get-checkout-settings.data', () => ({ getCheckoutSettingsData }))
mock.module('@/features/sales/data/get-pos-payment-methods-section.data', () => ({ getPosPaymentMethodsSectionData }))
mock.module('@/lib/prisma', () => ({ prisma: { storeCheckoutSettings: { upsert } } }))

const { getPosStartupAction } = await import('@/features/sales/actions/get-pos-startup.action')
const { SALE_SUCCESS_MESSAGES } = await import('@/features/sales/constants')

beforeEach(() => {
  stores = [
    { id: OTHER_STORE_ID, name: 'Other' },
    { id: PREVIEW_STORE_ID_FOR_TESTS, name: 'Preview' },
  ]
  accessErrors = {}
  for (const fn of [
    requireAuth,
    getUserPosStoresService,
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

describe('getPosStartupAction: happy path', () => {
  it('the startup never asks for paymentMethods: no part, no read of the methods', async () => {
    const result = await getPosStartupAction()

    expect(result.payload?.data).not.toHaveProperty('paymentMethods')
    expect(getPosPaymentMethodsSectionData).not.toHaveBeenCalled()
  })

  it('no remembered store: the first one, with its four parts and the stores list', async () => {
    const result = await getPosStartupAction()

    expect(result.hasError).toBe(false)
    expect(result.message).toBe(SALE_SUCCESS_MESSAGES.STORES_LOADED)
    expect(result.payload?.storeId).toBe(OTHER_STORE_ID)
    expect(result.payload?.stores).toHaveLength(2)
    expect(result.payload?.dataError).toBeUndefined()
    expect(result.payload?.data).toMatchObject({
      storeId: OTHER_STORE_ID,
      branches: { ok: true },
      checkoutSettings: { ok: true },
      nextSaleNumber: { ok: true, value: 42 },
    })
    expect(requireStoreAccessForAction).toHaveBeenCalledWith(OTHER_STORE_ID, 'user-1', 'can_create_orders')
  })

  it('the remembered store is the one used', async () => {
    const result = await getPosStartupAction({ rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS })
    expect(result.payload?.storeId).toBe(PREVIEW_STORE_ID_FOR_TESTS)
    expect(result.payload?.data?.storeId).toBe(PREVIEW_STORE_ID_FOR_TESTS)
  })

  it('a remembered store that is not in the list is ignored (the list is the access control)', async () => {
    const result = await getPosStartupAction({ rememberedStoreId: 'store-not-mine' })
    expect(result.payload?.storeId).toBe(OTHER_STORE_ID)
    expect(requireStoreAccessForAction).not.toHaveBeenCalledWith('store-not-mine', expect.anything(), expect.anything())
  })

  it('no stores: empty list, no store, no data, and no access check', async () => {
    stores = []
    const result = await getPosStartupAction({ rememberedStoreId: 'x' })
    expect(result.hasError).toBe(false)
    expect(result.payload).toEqual({ stores: [], storeId: null, data: null })
    expect(requireStoreAccessForAction).not.toHaveBeenCalled()
  })

  it('without a session: error, nothing is read', async () => {
    requireAuth.mockImplementationOnce(async () => {
      throw new Error('errors.notAuthenticated')
    })
    const result = await getPosStartupAction()
    expect(result.hasError).toBe(true)
    expect(getUserPosStoresService).not.toHaveBeenCalled()
  })
})

describe('getPosStartupAction: a store that refuses access', () => {
  it('remembered store disabled, another enabled: returns the enabled one with its data', async () => {
    accessErrors[PREVIEW_STORE_ID_FOR_TESTS] = new Error(STORE_ERROR_MESSAGES.DISABLED)

    const result = await getPosStartupAction({ rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS })

    expect(result.hasError).toBe(false)
    expect(result.payload?.storeId).toBe(OTHER_STORE_ID)
    expect(result.payload?.dataError).toBeUndefined()
    expect(result.payload?.data?.storeId).toBe(OTHER_STORE_ID)
    expect(result.payload?.data?.nextSaleNumber).toEqual({ ok: true, value: 42 })
    // The candidate was tried first, then the rest in list order.
    expect(requireStoreAccessForAction.mock.calls.map((call) => call[0])).toEqual([
      PREVIEW_STORE_ID_FOR_TESTS,
      OTHER_STORE_ID,
    ])
  })

  it('every access error (not found, no permission, closed, disabled) skips to the next store', async () => {
    stores = [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
      { id: 'c', name: 'C' },
      { id: 'd', name: 'D' },
      { id: THIRD_STORE_ID, name: 'Ok' },
    ]
    accessErrors = {
      a: new Error(STORE_ERROR_MESSAGES.NOT_FOUND),
      b: new Error(STORE_ERROR_MESSAGES.NO_PERMISSION),
      c: new Error(STORE_ERROR_MESSAGES.CLOSED),
      d: new Error(STORE_ERROR_MESSAGES.DISABLED),
    }

    const result = await getPosStartupAction()

    expect(result.payload?.storeId).toBe(THIRD_STORE_ID)
    expect(result.payload?.data?.storeId).toBe(THIRD_STORE_ID)
  })

  it('every store disabled: dataError true, data null, the stores list and a store id are kept', async () => {
    accessErrors[OTHER_STORE_ID] = new Error(STORE_ERROR_MESSAGES.DISABLED)
    accessErrors[PREVIEW_STORE_ID_FOR_TESTS] = new Error(STORE_ERROR_MESSAGES.DISABLED)

    const result = await getPosStartupAction({ rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS })

    expect(result.hasError).toBe(false)
    expect(result.payload?.dataError).toBe(true)
    expect(result.payload?.data).toBeNull()
    expect(result.payload?.stores).toHaveLength(2)
    expect(result.payload?.storeId).toBe(PREVIEW_STORE_ID_FOR_TESTS)
    expect(getPosStoreBranchesData).not.toHaveBeenCalled()
    expect(getLastSaleNumberData).not.toHaveBeenCalled()
  })

  it('a Prisma error in the access check fails the whole action, no dataError, no other store tried', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    accessErrors[PREVIEW_STORE_ID_FOR_TESTS] = new Prisma.PrismaClientKnownRequestError('connection lost', {
      code: 'P1001',
      clientVersion: '7.2.0',
    })

    const result = await getPosStartupAction({ rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS })
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(true)
    expect(result.payload).toBeNull()
    expect(requireStoreAccessForAction).toHaveBeenCalledTimes(1)
    expect(getPosStoreBranchesData).not.toHaveBeenCalled()
  })

  it('a generic (non access) Error in the access check is rethrown, not turned into dataError', async () => {
    accessErrors[OTHER_STORE_ID] = new Error('socket hang up')
    const result = await getPosStartupAction()
    expect(result.hasError).toBe(true)
    expect(result.payload).toBeNull()
  })
})

describe('getPosStartupAction: localShiftReference', () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ['null', { rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS, localShiftReference: null }],
    ['absent', { rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS }],
    ["'abc'", { rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS, localShiftReference: 'abc' }],
    ["''", { rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS, localShiftReference: '' }],
  ]

  for (const [label, input] of cases) {
    it(`${label} passes validation as null and the remembered store is still used`, async () => {
      const result = await getPosStartupAction(input)

      expect(result.hasError).toBe(false)
      expect(result.payload?.storeId).toBe(PREVIEW_STORE_ID_FOR_TESTS)
      expect(getMyCashShiftService).toHaveBeenCalledTimes(1)
      expect(getMyCashShiftService.mock.calls[0][3]).toBeNull()
      expect(result.payload?.data?.cashShift).toMatchObject({ ok: true, askedReference: null })
    })
  }

  it('a valid uuid is used when the store used is the remembered one', async () => {
    const result = await getPosStartupAction({
      rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS,
      localShiftReference: LOCAL_REF,
    })

    expect(getMyCashShiftService.mock.calls[0][3]).toBe(LOCAL_REF)
    expect(result.payload?.data?.cashShift).toMatchObject({ ok: true, askedReference: LOCAL_REF })
  })

  it('a valid uuid is NOT used when the startup skips to another store', async () => {
    stores = [
      { id: PREVIEW_STORE_ID_FOR_TESTS, name: 'Preview' },
      { id: OTHER_STORE_ID, name: 'Other' },
    ]
    accessErrors[OTHER_STORE_ID] = new Error(STORE_ERROR_MESSAGES.DISABLED)
    // Remembered = OTHER (disabled): falls to the preview store, which is not the remembered one.
    const result = await getPosStartupAction({ rememberedStoreId: OTHER_STORE_ID, localShiftReference: LOCAL_REF })

    expect(result.payload?.storeId).toBe(PREVIEW_STORE_ID_FOR_TESTS)
    expect(getMyCashShiftService).toHaveBeenCalledTimes(1)
    expect(getMyCashShiftService.mock.calls[0][3]).toBeNull()
    expect(result.payload?.data?.cashShift).toMatchObject({ askedReference: null })
  })

  it('no remembered store: a valid uuid is not used (the used store is not "the remembered")', async () => {
    stores = [{ id: PREVIEW_STORE_ID_FOR_TESTS, name: 'Preview' }]
    await getPosStartupAction({ localShiftReference: LOCAL_REF })
    expect(getMyCashShiftService.mock.calls[0][3]).toBeNull()
  })
})

describe('getPosStartupAction: sections', () => {
  it('cashShift only for a store with cash registers available; otherwise absent and not asked', async () => {
    const unavailable = await getPosStartupAction({ rememberedStoreId: OTHER_STORE_ID })
    expect(unavailable.payload?.data).not.toHaveProperty('cashShift')
    expect(getMyCashShiftService).not.toHaveBeenCalled()

    const available = await getPosStartupAction({ rememberedStoreId: PREVIEW_STORE_ID_FOR_TESTS })
    expect(available.payload?.data?.cashShift).toMatchObject({ ok: true })
    expect(getMyCashShiftService).toHaveBeenCalledTimes(1)
    expect(getMyCashShiftService.mock.calls[0].slice(0, 3)).toEqual([
      PREVIEW_STORE_ID_FOR_TESTS,
      'user-1',
      expect.objectContaining({ store: { id: PREVIEW_STORE_ID_FOR_TESTS } }),
    ])
  })

  it('an employee with can_create_orders gets checkoutSettings; no getCheckoutSettingsData, no upsert', async () => {
    const result = await getPosStartupAction({ rememberedStoreId: OTHER_STORE_ID })

    expect(result.payload?.data?.checkoutSettings).toEqual({
      ok: true,
      value: { id: 's', storeId: OTHER_STORE_ID, fiadoEnabled: true },
    } as never)
    expect(findPosCheckoutSettingsData).toHaveBeenCalledWith(OTHER_STORE_ID)
    expect(getCheckoutSettingsData).not.toHaveBeenCalled()
    expect(upsert).not.toHaveBeenCalled()
  })

  it('a failed part is { ok: false } and does not fail the others or the action', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    getPosStoreBranchesData.mockImplementationOnce(async () => {
      throw new Error('branches down')
    })

    const result = await getPosStartupAction()
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(false)
    expect(result.payload?.data?.branches).toEqual({ ok: false })
    expect(result.payload?.data?.nextSaleNumber).toEqual({ ok: true, value: 42 })
    expect(result.payload?.data?.checkoutSettings).toMatchObject({ ok: true })
  })
})
