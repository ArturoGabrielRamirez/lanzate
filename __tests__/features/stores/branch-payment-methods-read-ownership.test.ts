/**
 * Reading a branch's payment methods checks the branch is the store's (sales audit M32)
 *
 * getBranchPaymentMethodsAction and getAllBranchPaymentMethodsAction checked
 * permission over storeId and then read whatever branchId came in, so an
 * owner or employee of one store could read another store's alias, CBU, CUIT
 * and internal note by passing that store's branchId.
 *
 * Against the real dev DB; only requireAuth is mocked (the store access check
 * is real).
 */

import { afterAll, beforeAll, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'bpm-read-ownership-owner@example.com'
const VICTIM_EMAIL = 'bpm-read-ownership-victim@example.com'

let ownerId: string
let ownStoreId: string
let ownBranchId: string
let victimBranchId: string

mock.module('@/features/auth/utils', () => ({
  requireAuth: async () => ({ dbUser: { id: ownerId } }),
}))

const { getBranchPaymentMethodsAction } = await import('@/features/stores/actions/get-branch-payment-methods.action')
const { getAllBranchPaymentMethodsAction } = await import('@/features/stores/actions/get-all-branch-payment-methods.action')
const { BRANCH_ERROR_MESSAGES } = await import('@/features/stores/constants/messages')

async function cleanup() {
  for (const email of [OWNER_EMAIL, VICTIM_EMAIL]) {
    const store = { owner: { email } }
    await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store } } })
    await prisma.branch.deleteMany({ where: { store } })
    await prisma.store.deleteMany({ where: store })
    await prisma.user.deleteMany({ where: { email } })
  }
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'bpm-read-owner', supabaseId: 'bpm-read-owner' } })
  const victim = await prisma.user.create({ data: { email: VICTIM_EMAIL, username: 'bpm-read-victim', supabaseId: 'bpm-read-victim' } })
  const ownStore = await prisma.store.create({ data: { name: 'Propia', subdomain: 'bpm-read-ownership-own', ownerId: owner.id } })
  const victimStore = await prisma.store.create({ data: { name: 'Ajena', subdomain: 'bpm-read-ownership-victim', ownerId: victim.id } })
  const ownBranch = await prisma.branch.create({ data: { name: 'Centro', storeId: ownStore.id, isMain: true } })
  const victimBranch = await prisma.branch.create({ data: { name: 'Centro', storeId: victimStore.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: ownBranch.id, method: 'TRANSFER', alias: 'propia.banco' } })
  await prisma.branchPaymentMethod.create({ data: { branchId: victimBranch.id, method: 'TRANSFER', alias: 'ajena.banco', cuit: '20-12345678-9' } })
  await prisma.branchPaymentMethod.create({ data: { branchId: victimBranch.id, method: 'MERCADOPAGO', isEnabled: false, aliasMp: 'ajena.mp' } })
  ownerId = owner.id
  ownStoreId = ownStore.id
  ownBranchId = ownBranch.id
  victimBranchId = victimBranch.id
})

afterAll(async () => {
  await cleanup()
})

describe.each([
  ['getBranchPaymentMethodsAction', () => getBranchPaymentMethodsAction],
  ['getAllBranchPaymentMethodsAction', () => getAllBranchPaymentMethodsAction],
] as const)('%s', (_name, getAction) => {
  it("rejects another store's branch with its own storeId, without returning its data", async () => {
    const result = await getAction()(victimBranchId, ownStoreId)
    expect(result.hasError).toBe(true)
    expect(result.message).toBe(BRANCH_ERROR_MESSAGES.NOT_FOUND)
    expect(result.payload ?? null).toBeNull()
  })

  it("still returns the store's own branch methods", async () => {
    const result = await getAction()(ownBranchId, ownStoreId)
    expect(result.hasError).toBe(false)
    expect(result.payload?.map((m) => m.alias)).toEqual(['propia.banco'])
  })
})
