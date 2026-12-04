/**
 * findPosPaymentMethodsData Tests (POS fast load, stage 8b)
 *
 * - perBranchPaymentMethods true: the till's branch methods; false: the main branch's.
 * - Without a settings row (the read data returns the defaults): per branch.
 * - `internalNote` is always null, whatever the stored value; the rest of the row is kept.
 * - Never writes.
 * The settings read and the two stores data are mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types'

let perBranch = true
const settingsCalls: string[] = []
mock.module('@/features/sales/data/find-pos-checkout-settings.data', () => ({
  findPosCheckoutSettingsData: async (storeId: string) => {
    settingsCalls.push(storeId)
    return { storeId, perBranchPaymentMethods: perBranch }
  },
}))

function row(id: string, internalNote: string | null): BranchPaymentMethodRow {
  return {
    id,
    method: 'CASH',
    customKey: null,
    label: null,
    isEnabled: true,
    surchargeType: 'PERCENTAGE',
    surchargeValue: 5,
    alias: null,
    cbu: null,
    bank: null,
    accountHolder: null,
    cuit: null,
    aliasMp: null,
    paymentLink: null,
    internalNote,
    cardBrands: null,
    qrImageUrl: null,
    posShowCollectionCard: true,
    posShowShareButtons: true,
    posShowQr: true,
    posShowBrands: true,
    showInStorefront: true,
  }
}

const branchCalls: string[] = []
const mainCalls: string[] = []
mock.module('@/features/stores/data/get-branch-payment-methods.data', () => ({
  getBranchPaymentMethodsData: async (branchId: string) => {
    branchCalls.push(branchId)
    return [row('branch-row', 'secret of the owner')]
  },
}))
mock.module('@/features/stores/data/get-main-branch-payment-methods.data', () => ({
  getMainBranchPaymentMethodsData: async (storeId: string) => {
    mainCalls.push(storeId)
    return [row('main-row', 'other secret')]
  },
}))

// Any write through prisma would blow up: the data must not touch it
const writeCalls: string[] = []
const writer = () => async () => {
  writeCalls.push('write')
  return null
}
mock.module('@/lib/prisma', () => ({
  prisma: new Proxy(
    {},
    {
      get: () => ({ create: writer(), update: writer(), upsert: writer(), delete: writer(), deleteMany: writer(), updateMany: writer() }),
    },
  ),
}))

// Loaded after the mocks above
const { findPosPaymentMethodsData } = await import('@/features/sales/data/find-pos-payment-methods.data')

beforeEach(() => {
  perBranch = true
  settingsCalls.length = 0
  branchCalls.length = 0
  mainCalls.length = 0
  writeCalls.length = 0
})

describe('findPosPaymentMethodsData', () => {
  it('per branch: reads the till branch and not the main branch', async () => {
    perBranch = true

    const rows = await findPosPaymentMethodsData('store-1', 'branch-7')

    expect(rows.map((r) => r.id)).toEqual(['branch-row'])
    expect(branchCalls).toEqual(['branch-7'])
    expect(mainCalls).toEqual([])
    expect(settingsCalls).toEqual(['store-1'])
  })

  it('not per branch: reads the main branch of the store and not the till branch', async () => {
    perBranch = false

    const rows = await findPosPaymentMethodsData('store-1', 'branch-7')

    expect(rows.map((r) => r.id)).toEqual(['main-row'])
    expect(mainCalls).toEqual(['store-1'])
    expect(branchCalls).toEqual([])
  })

  it('without a settings row (defaults, perBranchPaymentMethods true): per branch', async () => {
    // findPosCheckoutSettingsData returns the defaults when there is no row; its default is per branch
    perBranch = true

    await findPosPaymentMethodsData('store-9', 'branch-1')

    expect(branchCalls).toEqual(['branch-1'])
    expect(mainCalls).toEqual([])
  })

  it('internalNote is null in every row, in both modes, and the rest of the row is kept', async () => {
    for (const value of [true, false]) {
      perBranch = value
      const rows = await findPosPaymentMethodsData('store-1', 'branch-7')
      expect(rows).toHaveLength(1)
      expect(rows[0].internalNote).toBeNull()
      expect(rows[0].surchargeValue).toBe(5)
      expect(rows[0].method).toBe('CASH')
    }
  })

  it('does not mutate the rows the stores data returned (maps to new objects)', async () => {
    const rows = await findPosPaymentMethodsData('store-1', 'branch-7')
    const again = await findPosPaymentMethodsData('store-1', 'branch-7')

    expect(rows[0]).not.toBe(again[0])
    expect(again[0].internalNote).toBeNull()
  })

  it('never writes', async () => {
    await findPosPaymentMethodsData('store-1', 'branch-7')
    perBranch = false
    await findPosPaymentMethodsData('store-1', 'branch-7')

    expect(writeCalls).toEqual([])
  })
})
