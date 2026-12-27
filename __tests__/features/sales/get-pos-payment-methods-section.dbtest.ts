/**
 * getPosPaymentMethodsSectionData - DB Tests (POS fast load, stage 9a)
 *
 * Against a throwaway database (bun run test:db get-pos-payment-methods-section):
 * - Two stores do not mix methods; a branch of the other store throws notFound and returns nothing.
 * - An archived branch throws notFound.
 * - Turning a method off takes it out of the part.
 * Rows live under their own owner and stores; cleanup always filters by store.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { getPosPaymentMethodsSectionData } from '@/features/sales/data/get-pos-payment-methods-section.data'
import { BRANCH_ERROR_MESSAGES } from '@/features/stores/constants/messages'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'get-pos-pm-section-owner@example.com'

let storeAId: string
let storeBId: string
let branchAId: string
let archivedAId: string
let branchBId: string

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

async function catchError(fn: () => Promise<unknown>): Promise<Error | null> {
  try {
    await fn()
    return null
  } catch (error) {
    return error as Error
  }
}

function methods(rows: Array<{ method: string }>) {
  return rows.map((r) => r.method).sort()
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'get-pos-pm-section-owner', supabaseId: 'get-pos-pm-section-owner' },
  })
  const storeA = await prisma.store.create({ data: { name: 'Seccion A', subdomain: 'get-pos-pm-sec-a', ownerId: owner.id } })
  const storeB = await prisma.store.create({ data: { name: 'Seccion B', subdomain: 'get-pos-pm-sec-b', ownerId: owner.id } })
  storeAId = storeA.id
  storeBId = storeB.id
  await prisma.storeCheckoutSettings.createMany({
    data: [
      { storeId: storeAId, perBranchPaymentMethods: true },
      { storeId: storeBId, perBranchPaymentMethods: true },
    ],
  })

  const branchA = await prisma.branch.create({ data: { name: 'Principal A', isMain: true, storeId: storeAId } })
  const archivedA = await prisma.branch.create({ data: { name: 'Archivada A', storeId: storeAId, deletedAt: new Date() } })
  const branchB = await prisma.branch.create({ data: { name: 'Principal B', isMain: true, storeId: storeBId } })
  branchAId = branchA.id
  archivedAId = archivedA.id
  branchBId = branchB.id

  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: branchAId, method: 'CASH' },
      { branchId: branchAId, method: 'TRANSFER' },
      { branchId: archivedAId, method: 'CASH' },
      { branchId: branchBId, method: 'MERCADOPAGO' },
    ],
  })
})

afterAll(async () => {
  await cleanup()
})

describe('getPosPaymentMethodsSectionData (database)', () => {
  it('two stores do not mix their methods', async () => {
    expect(methods(await getPosPaymentMethodsSectionData(storeAId, branchAId))).toEqual(['CASH', 'TRANSFER'])
    expect(methods(await getPosPaymentMethodsSectionData(storeBId, branchBId))).toEqual(['MERCADOPAGO'])
  })

  it("the other store's branch: throws notFound, in both directions", async () => {
    const aAsksB = await catchError(() => getPosPaymentMethodsSectionData(storeAId, branchBId))
    const bAsksA = await catchError(() => getPosPaymentMethodsSectionData(storeBId, branchAId))

    expect(aAsksB?.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
    expect(bAsksA?.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
  })

  it('an archived branch: throws notFound even if it still has methods', async () => {
    const error = await catchError(() => getPosPaymentMethodsSectionData(storeAId, archivedAId))
    expect(error?.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
  })

  it('a branch id that does not exist: throws notFound', async () => {
    const error = await catchError(() => getPosPaymentMethodsSectionData(storeAId, 'does-not-exist'))
    expect(error?.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
  })

  it('turning a method off takes it out of the part', async () => {
    await prisma.branchPaymentMethod.updateMany({
      where: { branchId: branchAId, method: 'TRANSFER' },
      data: { isEnabled: false },
    })

    expect(methods(await getPosPaymentMethodsSectionData(storeAId, branchAId))).toEqual(['CASH'])

    await prisma.branchPaymentMethod.updateMany({
      where: { branchId: branchAId, method: 'TRANSFER' },
      data: { isEnabled: true },
    })
    expect(methods(await getPosPaymentMethodsSectionData(storeAId, branchAId))).toEqual(['CASH', 'TRANSFER'])
  })
})
