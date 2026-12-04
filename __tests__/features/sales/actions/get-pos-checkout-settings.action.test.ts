/**
 * getPosCheckoutSettingsAction Tests (POS fast load, stage 8)
 *
 * The POS checkout settings are readable by the owner and by an employee with
 * `can_create_orders` (the settings screens stay owner-only elsewhere).
 * - Owner and employee with the permission receive the row.
 * - Employee without the permission: `noPermission`, the data is never read.
 * - Person outside the store: `notFound`, the data is never read.
 * - Unauthenticated: an error, no access check and no read.
 * - Closed store: rejected, no read.
 * The real requireStoreAccessForAction runs; only its data source, auth and the
 * settings read are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types'

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }))

let mockAuthUser: { id: string } | null = { id: 'user-1' }
mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => {
    if (!mockAuthUser) throw new Error('NOT_AUTHENTICATED')
    return { dbUser: mockAuthUser }
  },
}))

let mockAccess: StoreAccessContext | null = null
const accessCalls: Array<[string, string]> = []
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData: async (storeId: string, userId: string) => {
    accessCalls.push([storeId, userId])
    return mockAccess
  },
  getStoreAccessContextData: async () => mockAccess,
}))

const settingsRow: CheckoutSettingsRow = {
  id: 'settings-1',
  storeId: 'store-1',
  multiplePaymentsEnabled: true,
  perBranchPaymentMethods: true,
  payLaterEnabled: true,
  reservationsEnabled: true,
  fiadoEnabled: true,
  allowGuestCheckout: true,
  minimumOrderAmount: 5000,
  maximumOrderAmount: null,
  shippingFlatRate: null,
  shippingFreeAbove: null,
  reservationMinutesMercadoPago: 30,
  reservationHoursOther: 48,
}
const readCalls: string[] = []
mock.module('@/features/sales/data/find-pos-checkout-settings.data', () => ({
  findPosCheckoutSettingsData: async (storeId: string) => {
    readCalls.push(storeId)
    return settingsRow
  },
}))

// Loaded after the mocks above
const { getPosCheckoutSettingsAction } = await import('@/features/sales/actions/get-pos-checkout-settings.action')

function store(overrides: Record<string, unknown> = {}) {
  return { id: 'store-1', ownerId: 'owner-1', isEnabled: true, deletedAt: null, ...overrides } as unknown as StoreAccessContext['store']
}

function employeePermissions(overrides: Partial<StoreEmployeePermissions> = {}) {
  return { can_create_orders: false, ...overrides } as StoreEmployeePermissions
}

beforeEach(() => {
  mockAuthUser = { id: 'user-1' }
  mockAccess = null
  accessCalls.length = 0
  readCalls.length = 0
})

describe('getPosCheckoutSettingsAction', () => {
  it('the owner receives the settings row', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toEqual(settingsRow)
    expect(readCalls).toEqual(['store-1'])
    expect(accessCalls).toEqual([['store-1', 'user-1']])
  })

  it('an employee with can_create_orders receives the settings row', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBeFalsy()
    expect(result.payload?.fiadoEnabled).toBe(true)
    expect(result.payload?.minimumOrderAmount).toBe(5000)
    expect(readCalls).toEqual(['store-1'])
  })

  it('an employee without can_create_orders gets noPermission and nothing is read', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: false }) }

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect(readCalls).toEqual([])
  })

  it('a person outside the store gets notFound and nothing is read', async () => {
    mockAccess = null

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
    expect(readCalls).toEqual([])
  })

  it('an employee of a disabled store is rejected and nothing is read', async () => {
    mockAccess = {
      store: store({ isEnabled: false }),
      isOwner: false,
      permissions: employeePermissions({ can_create_orders: true }),
    }

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED)
    expect(readCalls).toEqual([])
  })

  it('a closed store is rejected even for the owner, and nothing is read', async () => {
    mockAccess = { store: store({ deletedAt: new Date('2026-11-01T00:00:00Z') }), isOwner: true, permissions: null }

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.CLOSED)
    expect(readCalls).toEqual([])
  })

  it('without a session: an error, no access check and no read', async () => {
    mockAuthUser = null

    const result = await getPosCheckoutSettingsAction('store-1')

    expect(result.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(readCalls).toEqual([])
  })
})
