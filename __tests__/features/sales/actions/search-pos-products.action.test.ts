/**
 * searchPosProductsAction Tests (POS fast load, stage 6)
 *
 * Access is checked by the action, before the service:
 * - The owner and an employee with `can_create_orders` get the products.
 * - An employee without the permission, a person outside the store, a
 *   disabled store (employee) and a closed store: an error and the service is
 *   not called (the client shows an empty list).
 * - Without a session: an error, no access check, no service call.
 * - The permission is checked over the received store and the authenticated user.
 * - A text longer than 100 characters is NOT rejected by validation (the
 *   service truncates it); an empty text and a missing store are.
 * - `branchId` missing or null reaches the service as null.
 * The real requireStoreAccessForAction runs; auth, its data source and the
 * service are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types'
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }))
mock.module('@/lib/prisma', () => ({ prisma: { marker: 'prisma' } }))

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

const products = [{ id: 'p1', name: 'Remera', imageUrl: null, isDigital: false, trackInventory: true, variants: [] }]
const serviceCalls: Array<{ storeId: string; branchId: string | null; query: string }> = []
mock.module('@/features/sales/services/search-pos-products.service', () => ({
  searchPosProductsService: async (params: { storeId: string; branchId: string | null; query: string }) => {
    serviceCalls.push(params)
    return products
  },
}))

// Loaded after the mocks above
const { searchPosProductsAction } = await import('@/features/sales/actions/search-pos-products.action')

function store(overrides: Record<string, unknown> = {}) {
  return { id: 'store-1', ownerId: 'owner-1', isEnabled: true, deletedAt: null, ...overrides } as unknown as StoreAccessContext['store']
}

function employeePermissions(overrides: Partial<StoreEmployeePermissions> = {}) {
  return { can_create_orders: false, ...overrides } as StoreEmployeePermissions
}

const input = { storeId: 'store-1', branchId: 'branch-1', query: 'remera' }

beforeEach(() => {
  mockAuthUser = { id: 'user-1' }
  mockAccess = null
  accessCalls.length = 0
  serviceCalls.length = 0
})

describe('searchPosProductsAction', () => {
  it('the owner receives the products', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toEqual(products)
    expect(serviceCalls).toEqual([{ storeId: 'store-1', branchId: 'branch-1', query: 'remera' }])
  })

  it('an employee with can_create_orders receives the products', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toEqual(products)
  })

  it('an employee without can_create_orders gets noPermission and the service is not called', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: false }) }

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect(result.payload).toBeNull()
    expect(serviceCalls).toEqual([])
  })

  it('a person outside the store gets notFound and the service is not called', async () => {
    mockAccess = null

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
    expect(serviceCalls).toEqual([])
  })

  it('an employee of a disabled store is rejected and the service is not called', async () => {
    mockAccess = { store: store({ isEnabled: false }), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED)
    expect(serviceCalls).toEqual([])
  })

  it('a closed store is rejected even for the owner', async () => {
    mockAccess = { store: store({ deletedAt: new Date('2026-11-01T00:00:00Z') }), isOwner: true, permissions: null }

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.CLOSED)
    expect(serviceCalls).toEqual([])
  })

  it('without a session: an error, no access check and no service call', async () => {
    mockAuthUser = null

    const result = await searchPosProductsAction(input)

    expect(result.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(serviceCalls).toEqual([])
  })

  it('checks the access over the received store and the authenticated user', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    await searchPosProductsAction({ ...input, storeId: 'store-7' })

    expect(accessCalls).toEqual([['store-7', 'user-1']])
  })

  it('a text longer than 100 characters is not rejected by validation (the service truncates)', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }
    const long = 'a'.repeat(300)

    const result = await searchPosProductsAction({ ...input, query: long })

    expect(result.hasError).toBeFalsy()
    expect(serviceCalls[0].query).toBe(long)
  })

  it('the text is trimmed by validation before reaching the service', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    await searchPosProductsAction({ ...input, query: '  remera  ' })

    expect(serviceCalls[0].query).toBe('remera')
  })

  it('an empty text (or only spaces) is a validation error, with no access check and no service call', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    const empty = await searchPosProductsAction({ ...input, query: '' })
    const spaces = await searchPosProductsAction({ ...input, query: '   ' })

    expect(empty.hasError).toBe(true)
    expect(spaces.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(serviceCalls).toEqual([])
  })

  it('a missing store is a validation error', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    const result = await searchPosProductsAction({ storeId: '', branchId: null, query: 'x' })

    expect(result.hasError).toBe(true)
    expect(serviceCalls).toEqual([])
  })

  it('branchId missing or null reaches the service as null', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    await searchPosProductsAction({ storeId: 'store-1', query: 'x' })
    await searchPosProductsAction({ storeId: 'store-1', branchId: null, query: 'x' })

    expect(serviceCalls.map((c) => c.branchId)).toEqual([null, null])
  })
})
