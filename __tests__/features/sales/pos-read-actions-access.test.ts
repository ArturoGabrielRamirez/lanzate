/**
 * POS read actions: store access control (POS fast load, stage 1, Q2)
 *
 * Without a database. Both actions used to answer for any storeId to anyone logged in:
 * - getTopProductsAction: any access to the store (owner or any employee) passes; a
 *   stranger is rejected and the ranking is not read.
 * - getLastSaleNumberAction: needs `can_create_orders` (the owner always has it); an employee
 *   without it and a stranger are rejected and the number is not read.
 * The guard itself (`requireStoreAccessForAction`) is exercised with a mocked access-context
 * data function, so the real permission rules run.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages'

type Member = { isOwner: boolean; permissions: Record<string, boolean>; isEnabled?: boolean } | null
let member: Member = null

const requireAuth = mock(async () => ({ dbUser: { id: 'user-1', email: 'u@test.com' } }))
const getStoreAccessContextByIdData = mock(async (storeId: string) =>
  member
    ? { isOwner: member.isOwner, permissions: member.permissions, store: { id: storeId, isEnabled: member.isEnabled ?? true, deletedAt: null } }
    : null,
)
const getTopProductsByStoreData = mock(async () => [{ productId: 'p1' }])
const getLastSaleNumberData = mock(async () => 15)

mock.module('@/features/auth/utils', () => ({ requireAuth }))
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData,
  getStoreAccessContextData: mock(async () => null),
}))
mock.module('@/features/sales/data/get-top-products-by-store.data', () => ({ getTopProductsByStoreData }))
mock.module('@/features/sales/data/get-last-sale-number.data', () => ({ getLastSaleNumberData }))
mock.module('@/lib/prisma', () => ({ prisma: {} }))

const { getTopProductsAction } = await import('@/features/sales/actions/get-top-products.action')
const { getLastSaleNumberAction } = await import('@/features/sales/actions/get-last-sale-number.action')

beforeEach(() => {
  member = null
  requireAuth.mockClear()
  getStoreAccessContextByIdData.mockClear()
  getTopProductsByStoreData.mockClear()
  getLastSaleNumberData.mockClear()
})

describe('getTopProductsAction: any access to the store', () => {
  it('the owner gets the ranking', async () => {
    member = { isOwner: true, permissions: {} }
    const result = await getTopProductsAction('store-1')
    expect(result.hasError).toBe(false)
    expect(result.payload).toEqual([{ productId: 'p1' }] as never)
    expect(getStoreAccessContextByIdData).toHaveBeenCalledWith('store-1', 'user-1')
  })

  it('an employee with no special permission gets the ranking (any access is enough)', async () => {
    member = { isOwner: false, permissions: { can_create_orders: false } }
    const result = await getTopProductsAction('store-1')
    expect(result.hasError).toBe(false)
    expect(getTopProductsByStoreData).toHaveBeenCalledWith('store-1')
  })

  it('a stranger is rejected and nothing is read', async () => {
    member = null
    const result = await getTopProductsAction('store-1')
    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
    expect(getTopProductsByStoreData).not.toHaveBeenCalled()
  })

  it('an employee of a disabled store is rejected', async () => {
    member = { isOwner: false, permissions: {}, isEnabled: false }
    const result = await getTopProductsAction('store-1')
    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.DISABLED)
    expect(getTopProductsByStoreData).not.toHaveBeenCalled()
  })

  it('without a session nothing is checked or read', async () => {
    requireAuth.mockImplementationOnce(async () => {
      throw new Error('errors.notAuthenticated')
    })
    const result = await getTopProductsAction('store-1')
    expect(result.hasError).toBe(true)
    expect(getStoreAccessContextByIdData).not.toHaveBeenCalled()
    expect(getTopProductsByStoreData).not.toHaveBeenCalled()
  })
})

describe('getLastSaleNumberAction: can_create_orders', () => {
  it('the owner always can', async () => {
    member = { isOwner: true, permissions: {} }
    const result = await getLastSaleNumberAction('store-1')
    expect(result.hasError).toBe(false)
    expect(result.payload).toBe(15)
  })

  it('an employee with can_create_orders gets the number', async () => {
    member = { isOwner: false, permissions: { can_create_orders: true } }
    const result = await getLastSaleNumberAction('store-1')
    expect(result.hasError).toBe(false)
    expect(getLastSaleNumberData).toHaveBeenCalledWith('store-1')
  })

  it('an employee without can_create_orders is rejected and the number is not read', async () => {
    member = { isOwner: false, permissions: { can_create_orders: false } }
    const result = await getLastSaleNumberAction('store-1')
    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NO_PERMISSION)
    expect(getLastSaleNumberData).not.toHaveBeenCalled()
  })

  it('a stranger is rejected and the number is not read', async () => {
    member = null
    const result = await getLastSaleNumberAction('store-1')
    expect(result.hasError).toBe(true)
    expect(result.message).toBe(STORE_ERROR_MESSAGES.NOT_FOUND)
    expect(getLastSaleNumberData).not.toHaveBeenCalled()
  })

  it('an empty storeId is rejected before any check', async () => {
    const result = await getLastSaleNumberAction('')
    expect(result.hasError).toBe(true)
    expect(getStoreAccessContextByIdData).not.toHaveBeenCalled()
  })

  it('without a session nothing is checked or read', async () => {
    requireAuth.mockImplementationOnce(async () => {
      throw new Error('errors.notAuthenticated')
    })
    const result = await getLastSaleNumberAction('store-1')
    expect(result.hasError).toBe(true)
    expect(getLastSaleNumberData).not.toHaveBeenCalled()
  })
})
