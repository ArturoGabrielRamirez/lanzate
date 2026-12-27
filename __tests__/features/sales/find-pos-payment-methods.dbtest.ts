/**
 * findPosPaymentMethodsData - DB Tests (POS fast load, stage 8b)
 *
 * Against a throwaway database (bun run test:db find-pos-payment-methods):
 * - Two stores do not mix their methods (per branch and main branch).
 * - Turning a method off in the branch takes it out of the result.
 * - It matches getPosOrderContextData(...).branchMethods for both values of
 *   perBranchPaymentMethods (the checkout offers what the charge validates).
 * - internalNote saved in the DB never comes back.
 * Rows are created under their own owner and stores, and cleaned by store id.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { findPosPaymentMethodsData } from '@/features/sales/data/find-pos-payment-methods.data'
import { getPosOrderContextData } from '@/features/sales/data/get-pos-order-context.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'find-pos-payment-methods-owner@example.com'

let storeAId: string
let storeBId: string
let mainAId: string
let secondAId: string
let mainBId: string

async function cleanup() {
  const owners = await prisma.user.findMany({ where: { email: OWNER_EMAIL }, select: { id: true } })
  const ownerIds = owners.map((owner) => owner.id)
  if (ownerIds.length === 0) return
  const stores = await prisma.store.findMany({ where: { ownerId: { in: ownerIds } }, select: { id: true } })
  const storeIds = stores.map((store) => store.id)
  if (storeIds.length > 0) {
    const branches = await prisma.branch.findMany({ where: { storeId: { in: storeIds } }, select: { id: true } })
    const branchIds = branches.map((branch) => branch.id)
    if (branchIds.length > 0) {
      await prisma.branchPaymentMethod.deleteMany({ where: { branchId: { in: branchIds } } })
      await prisma.branch.deleteMany({ where: { id: { in: branchIds } } })
    }
    await prisma.storeCheckoutSettings.deleteMany({ where: { storeId: { in: storeIds } } })
    await prisma.store.deleteMany({ where: { id: { in: storeIds } } })
  }
  await prisma.user.deleteMany({ where: { id: { in: ownerIds } } })
}

async function setPerBranch(storeId: string, perBranchPaymentMethods: boolean) {
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, perBranchPaymentMethods },
    update: { perBranchPaymentMethods },
  })
}

function keys(rows: Array<{ method: string; customKey: string | null }>) {
  return rows.map((r) => `${r.method}:${r.customKey ?? ''}`).sort()
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'find-pos-payment-methods-owner', supabaseId: 'find-pos-payment-methods-owner' },
  })
  const storeA = await prisma.store.create({ data: { name: 'Medios A', subdomain: 'find-pos-pm-a', ownerId: owner.id } })
  const storeB = await prisma.store.create({ data: { name: 'Medios B', subdomain: 'find-pos-pm-b', ownerId: owner.id } })
  storeAId = storeA.id
  storeBId = storeB.id

  const mainA = await prisma.branch.create({ data: { name: 'Principal A', isMain: true, storeId: storeAId } })
  const secondA = await prisma.branch.create({ data: { name: 'Segunda A', storeId: storeAId } })
  const mainB = await prisma.branch.create({ data: { name: 'Principal B', isMain: true, storeId: storeBId } })
  mainAId = mainA.id
  secondAId = secondA.id
  mainBId = mainB.id

  // Main A: cash + transfer. Second A: cash + card (with a surcharge and an internal note). Main B: only MercadoPago.
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: mainAId, method: 'CASH' },
      { branchId: mainAId, method: 'TRANSFER', internalNote: 'owner only' },
      { branchId: secondAId, method: 'CASH' },
      { branchId: secondAId, method: 'CARD', surchargeValue: 10, internalNote: 'owner only' },
      { branchId: mainBId, method: 'MERCADOPAGO' },
    ],
  })
})

afterAll(async () => {
  await cleanup()
})

describe('findPosPaymentMethodsData (database)', () => {
  it('per branch: returns the methods of the till branch, with the surcharge, and no internalNote', async () => {
    await setPerBranch(storeAId, true)

    const rows = await findPosPaymentMethodsData(storeAId, secondAId)

    expect(keys(rows)).toEqual(['CARD:', 'CASH:'])
    expect(rows.find((r) => r.method === 'CARD')?.surchargeValue).toBe(10)
    expect(rows.every((r) => r.internalNote === null)).toBe(true)
    // The note is really stored: the filter is the data's, not an empty column
    const stored = await prisma.branchPaymentMethod.findFirst({ where: { branchId: secondAId, method: 'CARD' } })
    expect(stored?.internalNote).toBe('owner only')
  })

  it('not per branch: returns the main branch methods whatever the till branch', async () => {
    await setPerBranch(storeAId, false)

    const rows = await findPosPaymentMethodsData(storeAId, secondAId)

    expect(keys(rows)).toEqual(['CASH:', 'TRANSFER:'])
    expect(rows.every((r) => r.internalNote === null)).toBe(true)
  })

  it('two stores do not mix their methods, in both modes', async () => {
    for (const perBranch of [true, false]) {
      await setPerBranch(storeAId, perBranch)
      await setPerBranch(storeBId, perBranch)

      const a = await findPosPaymentMethodsData(storeAId, mainAId)
      const b = await findPosPaymentMethodsData(storeBId, mainBId)

      expect(keys(a)).toEqual(['CASH:', 'TRANSFER:'])
      expect(keys(b)).toEqual(['MERCADOPAGO:'])
    }
  })

  it('turning a method off in the branch takes it out of the result', async () => {
    await setPerBranch(storeAId, true)
    await prisma.branchPaymentMethod.updateMany({ where: { branchId: secondAId, method: 'CARD' }, data: { isEnabled: false } })

    const rows = await findPosPaymentMethodsData(storeAId, secondAId)

    expect(keys(rows)).toEqual(['CASH:'])

    await prisma.branchPaymentMethod.updateMany({ where: { branchId: secondAId, method: 'CARD' }, data: { isEnabled: true } })
    expect(keys(await findPosPaymentMethodsData(storeAId, secondAId))).toEqual(['CARD:', 'CASH:'])
  })

  it('matches getPosOrderContextData(...).branchMethods for both values of perBranchPaymentMethods', async () => {
    for (const perBranch of [true, false]) {
      await setPerBranch(storeAId, perBranch)

      const rows = await findPosPaymentMethodsData(storeAId, secondAId)
      const context = await getPosOrderContextData(storeAId, secondAId)

      expect(keys(rows)).toEqual(keys(context.branchMethods))
    }
  })

  it('a store without a settings row is treated as per branch, and reading leaves no settings row behind', async () => {
    await prisma.storeCheckoutSettings.deleteMany({ where: { storeId: storeBId } })

    const rows = await findPosPaymentMethodsData(storeBId, mainBId)

    expect(keys(rows)).toEqual(['MERCADOPAGO:'])
    expect(await prisma.storeCheckoutSettings.count({ where: { storeId: storeBId } })).toBe(0)
  })
})
