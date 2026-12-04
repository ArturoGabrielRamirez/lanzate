/**
 * getPosPaymentMethodsAction Tests (POS fast load, stage 8b)
 *
 * The enabled payment methods of the till's branch are readable by the owner and
 * by an employee with `can_create_orders`:
 * - Owner and employee with the permission receive the methods.
 * - Employee without the permission: `noPermission`, the branch is not looked up and nothing is read.
 * - Person outside the store: `notFound`, nothing is read.
 * - A branch of another store (or archived): `errors.branch.notFound`, nothing is read.
 * - Unauthenticated: an error, no access check and no read.
 * - Closed or disabled store: rejected, no read.
 * - Input without `branchId`: validation error, no access check.
 * The real requireStoreAccessForAction runs; only auth, its data source, the
 * branch lookup and the methods read are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { StoreAccessContext, StoreEmployeePermissions } from '@/features/employees/types/employee.types'
import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

mock.module('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }))

const prismaMarker = { marker: 'prisma' }
mock.module('@/lib/prisma', () => ({ prisma: prismaMarker }))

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

let branchFound = true
const branchCalls: Array<[unknown, string, string]> = []
mock.module('@/features/sales/data/find-active-store-branch.data', () => ({
  findActiveStoreBranchData: async (tx: unknown, branchId: string, storeId: string) => {
    branchCalls.push([tx, branchId, storeId])
    return branchFound ? branchId : null
  },
}))

const methodRows = [
  { id: 'pm-1', method: 'CASH', customKey: null, label: null, isEnabled: true, internalNote: null },
  { id: 'pm-2', method: 'TRANSFER', customKey: null, label: null, isEnabled: true, internalNote: null },
] as unknown as BranchPaymentMethodRow[]
const readCalls: Array<[string, string]> = []
mock.module('@/features/sales/data/find-pos-payment-methods.data', () => ({
  findPosPaymentMethodsData: async (storeId: string, branchId: string) => {
    readCalls.push([storeId, branchId])
    return methodRows
  },
}))

// Loaded after the mocks above
const { getPosPaymentMethodsAction } = await import('@/features/sales/actions/get-pos-payment-methods.action')

function store(overrides: Record<string, unknown> = {}) {
  return { id: 'store-1', ownerId: 'owner-1', isEnabled: true, deletedAt: null, ...overrides } as unknown as StoreAccessContext['store']
}

function employeePermissions(overrides: Partial<StoreEmployeePermissions> = {}) {
  return { can_create_orders: false, ...overrides } as StoreEmployeePermissions
}

const input = { storeId: 'store-1', branchId: 'branch-1' }

beforeEach(() => {
  mockAuthUser = { id: 'user-1' }
  mockAccess = null
  branchFound = true
  accessCalls.length = 0
  branchCalls.length = 0
  readCalls.length = 0
})

describe('getPosPaymentMethodsAction', () => {
  it('the owner receives the methods', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toEqual(methodRows)
    expect(readCalls).toEqual([['store-1', 'branch-1']])
    expect(accessCalls).toEqual([['store-1', 'user-1']])
  })

  it('an employee with can_create_orders receives the methods', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBeFalsy()
    expect(result.payload).toHaveLength(2)
    expect(readCalls).toEqual([['store-1', 'branch-1']])
  })

  it('an employee with can_manage_branches but without can_create_orders is rejected', async () => {
    mockAccess = {
      store: store(),
      isOwner: false,
      permissions: employeePermissions({ can_create_orders: false, can_manage_branches: true } as Partial<StoreEmployeePermissions>),
    }

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect(readCalls).toEqual([])
  })

  it('an employee without can_create_orders gets noPermission, the branch is not looked up and nothing is read', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: false }) }

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect(branchCalls).toEqual([])
    expect(readCalls).toEqual([])
  })

  it('a person outside the store gets notFound, the branch is not looked up and nothing is read', async () => {
    mockAccess = null

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
    expect(branchCalls).toEqual([])
    expect(readCalls).toEqual([])
  })

  it('a branch of another store (or archived) gets errors.branch.notFound and no methods are read', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }
    branchFound = false

    const result = await getPosPaymentMethodsAction({ storeId: 'store-1', branchId: 'branch-of-store-2' })

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
    expect(result.payload).toBeNull()
    expect(readCalls).toEqual([])
  })

  it('checks the permission over can_create_orders of the received store, and looks the branch up with that same storeId', async () => {
    mockAccess = { store: store(), isOwner: false, permissions: employeePermissions({ can_create_orders: true }) }

    await getPosPaymentMethodsAction(input)

    expect(accessCalls).toEqual([['store-1', 'user-1']])
    expect(branchCalls).toHaveLength(1)
    expect(branchCalls[0][0]).toBe(prismaMarker)
    expect(branchCalls[0][1]).toBe('branch-1')
    expect(branchCalls[0][2]).toBe('store-1')
  })

  it('an employee of a disabled store is rejected and nothing is read', async () => {
    mockAccess = {
      store: store({ isEnabled: false }),
      isOwner: false,
      permissions: employeePermissions({ can_create_orders: true }),
    }

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED)
    expect(branchCalls).toEqual([])
    expect(readCalls).toEqual([])
  })

  it('a closed store is rejected even for the owner, and nothing is read', async () => {
    mockAccess = { store: store({ deletedAt: new Date('2026-11-01T00:00:00Z') }), isOwner: true, permissions: null }

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.CLOSED)
    expect(branchCalls).toEqual([])
    expect(readCalls).toEqual([])
  })

  it('without a session: an error, no access check, no branch lookup and no read', async () => {
    mockAuthUser = null

    const result = await getPosPaymentMethodsAction(input)

    expect(result.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(branchCalls).toEqual([])
    expect(readCalls).toEqual([])
  })

  it('without branchId: a validation error, no access check and no read', async () => {
    mockAccess = { store: store(), isOwner: true, permissions: null }

    const result = await getPosPaymentMethodsAction({ storeId: 'store-1' } as unknown as { storeId: string; branchId: string })

    expect(result.hasError).toBe(true)
    expect(accessCalls).toEqual([])
    expect(branchCalls).toEqual([])
    expect(readCalls).toEqual([])
  })
})
