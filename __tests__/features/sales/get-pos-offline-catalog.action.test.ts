/**
 * getPosOfflineCatalogAction Tests (offline, stage 3a, spec 4.2)
 *
 * Pattern of searchPosProductsAction: the real requireStoreAccessForAction runs; auth, its data source and the
 * service are mocked.
 * - The owner and an employee with `can_create_orders` get the page.
 * - An employee without the permission, a person outside the store, a disabled store (employee) and a closed
 *   store: an error and the service is not called.
 * - Without a session: an error, no access check, no service call.
 * - The access is checked over the received store and the authenticated user.
 * - Schema: limit 50 to 500 (default 300), integer, storeId required, cursor null by default.
 * - The result has no `cost` property at any level.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types'
import type { PosOfflineCatalogPage } from '@/features/sales/types/pos-offline-catalog.types'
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

const page: PosOfflineCatalogPage = {
  products: [
    {
      id: 'p1',
      name: 'Remera',
      imageUrl: null,
      isDigital: false,
      trackInventory: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      variants: [
        { id: 'v1', sku: 'R-1', barcode: null, price: 1500, trackInventory: true, label: 'Rojo / M', stockByBranch: { b1: 4 } },
      ],
    },
  ],
  nextCursor: 'p1',
  generatedAt: '2026-12-05T00:00:00.000Z',
}
const serviceCalls: Array<{ storeId: string; cursor: string | null; limit: number }> = []
mock.module('@/features/sales/services/get-pos-offline-catalog.service', () => ({
  getPosOfflineCatalogService: async (params: { storeId: string; cursor: string | null; limit: number }) => {
    serviceCalls.push(params)
    return page
  },
}))

// Loaded after the mocks above
const { getPosOfflineCatalogAction } = await import('@/features/sales/actions/get-pos-offline-catalog.action')

function store(overrides: Record<string, unknown> = {}) {
  return { id: 'store-1', ownerId: 'owner-1', isEnabled: true, deletedAt: null, ...overrides } as unknown as StoreAccessContext['store']
}

function employeePermissions(overrides: Partial<StoreEmployeePermissions> = {}) {
  return { can_create_orders: false, ...overrides } as StoreEmployeePermissions
}

function hasCostKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasCostKey)
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([key, inner]) => key === 'cost' || hasCostKey(inner))
  }
  return false
}

const input = { storeId: 'store-1' }

beforeEach(() => {
  mockAuthUser = { id: 'user-1' }
  mockAccess = { store: store(), isOwner: true, permissions: null }
  accessCalls.length = 0
  serviceCalls.length = 0
})

describe('getPosOfflineCatalogAction: access', () => {
  it('the owner receives the page', async () => {
    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toEqual(page)
    expect(serviceCalls).toEqual([{ storeId: 'store-1', cursor: null, limit: 300 }])
  })

  it('an employee with can_create_orders receives the page', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toEqual(page)
  })

  it('an employee without can_create_orders gets noPermission and the service is not called', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: false }) }

    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect(result.payload).toBeNull()
    expect(serviceCalls).toEqual([])
  })

  it('a person outside the store gets notFound and the service is not called', async () => {
    mockAccess = null

    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
    expect(serviceCalls).toEqual([])
  })

  it('an employee of a disabled store is rejected and the service is not called', async () => {
    mockAccess = { store: store({ isEnabled: false }), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED)
    expect(serviceCalls).toEqual([])
  })

  it('a closed store is rejected even for the owner', async () => {
    mockAccess = { store: store({ deletedAt: new Date('2026-11-01T00:00:00Z') }), isOwner: true, permissions: null }

    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.CLOSED)
    expect(serviceCalls).toEqual([])
  })

  it('without a session: an error, no access check and no service call', async () => {
    mockAuthUser = null

    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(serviceCalls).toEqual([])
  })

  it('checks the access over the received store and the authenticated user', async () => {
    await getPosOfflineCatalogAction({ storeId: 'store-7' })

    expect(accessCalls).toEqual([['store-7', 'user-1']])
    expect(serviceCalls[0].storeId).toBe('store-7')
  })
})

describe('getPosOfflineCatalogAction: schema', () => {
  it('accepts the limits 50 and 500 and passes them to the service', async () => {
    await getPosOfflineCatalogAction({ storeId: 'store-1', limit: 50 })
    await getPosOfflineCatalogAction({ storeId: 'store-1', limit: 500 })

    expect(serviceCalls.map((c) => c.limit)).toEqual([50, 500])
  })

  it('rejects 49 and 501, with no access check and no service call', async () => {
    const low = await getPosOfflineCatalogAction({ storeId: 'store-1', limit: 49 })
    const high = await getPosOfflineCatalogAction({ storeId: 'store-1', limit: 501 })

    expect(low.hasError).toBe(true)
    expect(high.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(serviceCalls).toEqual([])
  })

  it('rejects a non-integer limit', async () => {
    const result = await getPosOfflineCatalogAction({ storeId: 'store-1', limit: 100.5 })

    expect(result.hasError).toBe(true)
    expect(serviceCalls).toEqual([])
  })

  it('a missing store is a validation error', async () => {
    const result = await getPosOfflineCatalogAction({ storeId: '' })

    expect(result.hasError).toBe(true)
    expect(serviceCalls).toEqual([])
  })

  it('the cursor reaches the service; missing or null reaches it as null', async () => {
    await getPosOfflineCatalogAction({ storeId: 'store-1', cursor: 'p9' })
    await getPosOfflineCatalogAction({ storeId: 'store-1', cursor: null })
    await getPosOfflineCatalogAction({ storeId: 'store-1' })

    expect(serviceCalls.map((c) => c.cursor)).toEqual(['p9', null, null])
  })

  it('the default limit is 300', async () => {
    await getPosOfflineCatalogAction({ storeId: 'store-1' })

    expect(serviceCalls[0].limit).toBe(300)
  })
})

describe('getPosOfflineCatalogAction: no cost', () => {
  it('the result has no `cost` property at any level', async () => {
    const result = await getPosOfflineCatalogAction(input)

    expect(result.hasError).toBeFalsy()
    expect(hasCostKey(result)).toBe(false)
    expect(JSON.stringify(result)).not.toContain('"cost"')
  })

  it('the helper does detect a nested cost (the check is not vacuous)', () => {
    expect(hasCostKey({ products: [{ variants: [{ cost: 1 }] }] })).toBe(true)
    expect(hasCostKey({ products: [{ variants: [{ price: 1 }] }] })).toBe(false)
  })
})
