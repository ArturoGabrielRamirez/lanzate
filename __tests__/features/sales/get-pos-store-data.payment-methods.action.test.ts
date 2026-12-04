/**
 * getPosStoreDataAction, paymentMethods part (POS fast load, stage 9a, spec 4.7 and 9)
 *
 * Without a database: auth, the access guard and each data function are mocked; the schema,
 * `loadPosStoreSections` and `getPosPaymentMethodsSectionData` are real (only the branch
 * check and the methods read under it are mocked, so "no method is read" is proven for real).
 * - ['paymentMethods'] + branchId: the part comes back and the other four are not read.
 * - Access (can_create_orders) is checked before reading: no permission, stranger, disabled or
 *   closed store fail the whole action and the methods are not read.
 * - Branch of another store or archived: the part is { ok: false }, no method read, the other parts survive.
 * - A methods read that fails does not take down the other parts.
 * - The default request (four parts) does not include paymentMethods.
 */

import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'

import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

const STORE_ID = 'store-plain'
const METHODS = [{ id: 'm1', method: 'CASH' }]

let accessError: Error | null = null
// branchId -> storeId that owns it (archived branches are simply absent)
let activeBranches: Record<string, string> = { 'branch-1': STORE_ID, 'branch-other': 'other-store' }

const requireAuth = mock(async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }))
const requireStoreAccessForAction = mock(async (storeId: string) => {
  if (accessError) throw accessError
  return { isOwner: false, permissions: { can_create_orders: true }, store: { id: storeId } }
})
const getPosStoreBranchesData = mock(async () => [{ id: 'branch-1', name: 'Main' }])
const findPosCheckoutSettingsData = mock(async (storeId: string) => ({ id: 's', storeId }))
const getLastSaleNumberData = mock(async () => 7)
const getMyCashShiftService = mock(async (storeId: string, ..._rest: unknown[]) => ({ shift: null, storeId }))
const findActiveStoreBranchData = mock(async (_tx: unknown, branchId: string, storeId: string) =>
  activeBranches[branchId] === storeId ? branchId : null,
)
const findPosPaymentMethodsData = mock(async (_storeId: string, _branchId: string) => METHODS as never[])

mock.module('@/features/auth/utils', () => ({ requireAuth }))
mock.module('@/features/stores/services/require-store-access.service', () => ({ requireStoreAccessForAction }))
mock.module('@/features/sales/data/get-pos-store-branches.data', () => ({ getPosStoreBranchesData }))
mock.module('@/features/sales/data/find-pos-checkout-settings.data', () => ({ findPosCheckoutSettingsData }))
mock.module('@/features/sales/data/get-last-sale-number.data', () => ({ getLastSaleNumberData }))
mock.module('@/features/cash-registers/services/get-my-cash-shift.service', () => ({ getMyCashShiftService }))
mock.module('@/features/sales/data/find-active-store-branch.data', () => ({ findActiveStoreBranchData }))
mock.module('@/features/sales/data/find-pos-payment-methods.data', () => ({ findPosPaymentMethodsData }))
mock.module('@/lib/prisma', () => ({ prisma: {} }))

const { getPosStoreDataAction } = await import('@/features/sales/actions/get-pos-store-data.action')

const OTHER_READS = [getPosStoreBranchesData, findPosCheckoutSettingsData, getLastSaleNumberData, getMyCashShiftService]

beforeEach(() => {
  accessError = null
  activeBranches = { 'branch-1': STORE_ID, 'branch-other': 'other-store' }
  for (const fn of [
    requireAuth,
    requireStoreAccessForAction,
    ...OTHER_READS,
    findActiveStoreBranchData,
    findPosPaymentMethodsData,
  ]) {
    fn.mockClear()
  }
})

describe('getPosStoreDataAction: paymentMethods', () => {
  it("['paymentMethods'] with branchId returns only that part and reads none of the other four", async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'], branchId: 'branch-1' })

    expect(result.hasError).toBe(false)
    expect(result.payload).toEqual({ storeId: STORE_ID, paymentMethods: { ok: true, value: METHODS } } as never)
    expect(requireStoreAccessForAction).toHaveBeenCalledWith(STORE_ID, 'user-1', 'can_create_orders')
    expect(findPosPaymentMethodsData).toHaveBeenCalledWith(STORE_ID, 'branch-1')
    for (const fn of OTHER_READS) expect(fn).not.toHaveBeenCalled()
  })

  it('an empty list of methods is a successful part (not an error)', async () => {
    findPosPaymentMethodsData.mockImplementationOnce(async () => [])
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'], branchId: 'branch-1' })
    expect(result.payload?.paymentMethods).toEqual({ ok: true, value: [] })
  })

  it('without branchId: validation error, nothing read, no access check', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'] })

    expect(result.hasError).toBe(true)
    expect(requireStoreAccessForAction).not.toHaveBeenCalled()
    expect(findActiveStoreBranchData).not.toHaveBeenCalled()
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('with branchId null: validation error, nothing read', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'], branchId: null })
    expect(result.hasError).toBe(true)
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('branchId without the section is ignored: no methods read, no paymentMethods part', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['nextSaleNumber'], branchId: 'branch-1' })

    expect(result.payload).toEqual({ storeId: STORE_ID, nextSaleNumber: { ok: true, value: 7 } })
    expect(findActiveStoreBranchData).not.toHaveBeenCalled()
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('the default request (four parts) does not include paymentMethods', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID })

    expect(result.payload).not.toHaveProperty('paymentMethods')
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('the default request with a branchId still does not include paymentMethods', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, branchId: 'branch-1' })
    expect(result.payload).not.toHaveProperty('paymentMethods')
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('an unknown section key is still rejected', async () => {
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['orders' as never], branchId: 'branch-1' })
    expect(result.hasError).toBe(true)
    expect(requireStoreAccessForAction).not.toHaveBeenCalled()
  })

  it('together with other parts: all come back', async () => {
    const result = await getPosStoreDataAction({
      storeId: STORE_ID,
      sections: ['branches', 'nextSaleNumber', 'paymentMethods'],
      branchId: 'branch-1',
    })

    expect(result.payload).toEqual({
      storeId: STORE_ID,
      branches: { ok: true, value: [{ id: 'branch-1', name: 'Main' }] },
      nextSaleNumber: { ok: true, value: 7 },
      paymentMethods: { ok: true, value: METHODS },
    } as never)
  })
})

describe('getPosStoreDataAction: paymentMethods access', () => {
  for (const [label, message] of [
    ['no permission', STORE_ERROR_MESSAGES.NO_PERMISSION],
    ['stranger / not found', STORE_ERROR_MESSAGES.NOT_FOUND],
    ['disabled store', STORE_ERROR_MESSAGES.DISABLED],
    ['closed store', STORE_ERROR_MESSAGES.CLOSED],
  ] as const) {
    it(`${label}: the whole action fails and not even the branch or the methods are read`, async () => {
      accessError = new Error(message)

      const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'], branchId: 'branch-1' })

      expect(result.hasError).toBe(true)
      expect(result.message).toBe(message)
      expect(result.payload).toBeNull()
      expect(findActiveStoreBranchData).not.toHaveBeenCalled()
      expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
      for (const fn of OTHER_READS) expect(fn).not.toHaveBeenCalled()
    })
  }
})

describe('getPosStoreDataAction: paymentMethods failures', () => {
  it('a branch of another store: the part is { ok: false }, no method read', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'], branchId: 'branch-other' })
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(false)
    expect(result.payload).toEqual({ storeId: STORE_ID, paymentMethods: { ok: false } } as never)
    expect(findActiveStoreBranchData.mock.calls[0][1]).toBe('branch-other')
    expect(findActiveStoreBranchData.mock.calls[0][2]).toBe(STORE_ID)
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('an archived or missing branch: the part is { ok: false }, no method read', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    const result = await getPosStoreDataAction({ storeId: STORE_ID, sections: ['paymentMethods'], branchId: 'archived' })
    consoleSpy.mockRestore()

    expect(result.payload?.paymentMethods).toEqual({ ok: false })
    expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
  })

  it('a foreign branch does not take down the other parts asked together', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    const result = await getPosStoreDataAction({
      storeId: STORE_ID,
      sections: ['branches', 'checkoutSettings', 'nextSaleNumber', 'paymentMethods'],
      branchId: 'branch-other',
    })
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(false)
    expect(result.payload?.paymentMethods).toEqual({ ok: false })
    expect(result.payload?.branches).toMatchObject({ ok: true })
    expect(result.payload?.checkoutSettings).toMatchObject({ ok: true })
    expect(result.payload?.nextSaleNumber).toEqual({ ok: true, value: 7 })
  })

  it('a methods read that fails is { ok: false } and the other parts survive', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    findPosPaymentMethodsData.mockImplementationOnce(async () => {
      throw new Error('methods down')
    })
    const result = await getPosStoreDataAction({
      storeId: STORE_ID,
      sections: ['branches', 'paymentMethods'],
      branchId: 'branch-1',
    })
    consoleSpy.mockRestore()

    expect(result.hasError).toBe(false)
    expect(result.payload?.paymentMethods).toEqual({ ok: false })
    expect(result.payload?.branches).toMatchObject({ ok: true })
  })

  it('another part failing does not take down the methods', async () => {
    const consoleSpy = spyOn(console, 'error').mockImplementation(() => {})
    getLastSaleNumberData.mockImplementationOnce(async () => {
      throw new Error('number down')
    })
    const result = await getPosStoreDataAction({
      storeId: STORE_ID,
      sections: ['nextSaleNumber', 'paymentMethods'],
      branchId: 'branch-1',
    })
    consoleSpy.mockRestore()

    expect(result.payload?.nextSaleNumber).toEqual({ ok: false })
    expect(result.payload?.paymentMethods).toEqual({ ok: true, value: METHODS } as never)
  })
})
