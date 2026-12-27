/**
 * getPosPaymentMethodsSectionData Tests (POS fast load, stage 9a, spec 4.7)
 *
 * - Active branch of the store: delegates to `findPosPaymentMethodsData(storeId, branchId)`.
 * - Branch of another store, archived or missing: throws `errors.branch.notFound` and reads no method.
 * - The branch check receives the same `branchId` and `storeId`.
 * The branch check and the methods read are mocked (prisma too, to prove it never writes).
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages'

const PRISMA = { branch: { create: mock(async () => ({})), update: mock(async () => ({})) } }
let activeBranch: string | null = 'branch-1'
const findActiveStoreBranchData = mock(async (_tx: unknown, _branchId: string, _storeId: string) => activeBranch)
const findPosPaymentMethodsData = mock(async (_storeId: string, _branchId: string) => [{ method: 'CASH' }] as never[])

mock.module('@/lib/prisma', () => ({ prisma: PRISMA }))
mock.module('@/features/sales/data/find-active-store-branch.data', () => ({ findActiveStoreBranchData }))
mock.module('@/features/sales/data/find-pos-payment-methods.data', () => ({ findPosPaymentMethodsData }))

const { getPosPaymentMethodsSectionData } = await import('@/features/sales/data/get-pos-payment-methods-section.data')

async function catchError(fn: () => Promise<unknown>): Promise<Error | null> {
  try {
    await fn()
    return null
  } catch (error) {
    return error as Error
  }
}

beforeEach(() => {
  activeBranch = 'branch-1'
  findActiveStoreBranchData.mockClear()
  findPosPaymentMethodsData.mockClear()
})

describe('getPosPaymentMethodsSectionData', () => {
  it('an active branch of the store: returns what findPosPaymentMethodsData reads, with the same ids', async () => {
    const result = await getPosPaymentMethodsSectionData('store-1', 'branch-1')

    expect(result).toEqual([{ method: 'CASH' }] as never)
    expect(findActiveStoreBranchData).toHaveBeenCalledTimes(1)
    expect(findActiveStoreBranchData.mock.calls[0][1]).toBe('branch-1')
    expect(findActiveStoreBranchData.mock.calls[0][2]).toBe('store-1')
    expect(findPosPaymentMethodsData).toHaveBeenCalledWith('store-1', 'branch-1')
  })

  for (const label of ['another store, archived or missing']) {
    it(`a branch that is not active in the store (${label}): throws notFound and reads no method`, async () => {
      activeBranch = null

      const error = await catchError(() => getPosPaymentMethodsSectionData('store-1', 'foreign-branch'))

      expect(error?.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
      expect(findActiveStoreBranchData.mock.calls[0][1]).toBe('foreign-branch')
      expect(findActiveStoreBranchData.mock.calls[0][2]).toBe('store-1')
      expect(findPosPaymentMethodsData).not.toHaveBeenCalled()
    })
  }

  it('never writes', async () => {
    await getPosPaymentMethodsSectionData('store-1', 'branch-1')
    expect(PRISMA.branch.create).not.toHaveBeenCalled()
    expect(PRISMA.branch.update).not.toHaveBeenCalled()
  })
})
