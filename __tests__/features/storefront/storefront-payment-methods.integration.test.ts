/**
 * Storefront payment methods — Integration Tests
 * (sales-full-audit-2026-10-28.md, M15 and M16)
 *
 * The checkout list (getStorefrontPaymentMethodsData) and the server check of
 * the buyer's choice (findStorefrontPaymentMethodData) share one rule:
 * - M16: with "same payment methods for every branch" (perBranchPaymentMethods
 *   off) they use the main branch's methods, like the POS;
 * - M15: only methods shown in the storefront, never cuenta corriente; and the
 *   branch panel now saves "Mostrar en la tienda" (showInStorefront).
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { findStorefrontPaymentMethodData } from '@/features/sales/data/find-storefront-payment-method.data'
import { getStorefrontPaymentMethodsData } from '@/features/storefront/orders/data/get-storefront-payment-methods.data'
import { updateBranchPaymentMethodsData } from '@/features/stores/data/update-branch-payment-methods.data'
import { prisma } from '@/lib/prisma'

import type { OrderPaymentMethod } from '@prisma/client'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'storefront-payment-methods-test@example.com'

let storeId: string
let mainBranchId: string
let northBranchId: string
let methodIds: Record<'CASH' | 'TRANSFER' | 'ACCOUNT', string>

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function setPerBranch(perBranchPaymentMethods: boolean) {
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, perBranchPaymentMethods },
    update: { perBranchPaymentMethods },
  })
}

function find(branchPaymentMethodId: string, branchId: string) {
  return prisma.$transaction((tx) => findStorefrontPaymentMethodData(tx, branchPaymentMethodId, branchId))
}

async function listedTypes(branchId: string): Promise<OrderPaymentMethod[]> {
  return (await getStorefrontPaymentMethodsData(branchId)).map((m) => m.type as OrderPaymentMethod)
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'sf-payment-methods', supabaseId: 'sf-payment-methods' } })
  const store = await prisma.store.create({ data: { name: 'Medios Tienda', subdomain: 'storefront-payment-methods-test', ownerId: user.id } })
  const main = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const north = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id, isMain: false } })
  storeId = store.id
  mainBranchId = main.id
  northBranchId = north.id

  // Main branch: cash shown online, transfer hidden online, cuenta corriente enabled.
  // North has no methods of its own.
  const cash = await prisma.branchPaymentMethod.create({ data: { branchId: main.id, method: 'CASH' } })
  const transfer = await prisma.branchPaymentMethod.create({ data: { branchId: main.id, method: 'TRANSFER', showInStorefront: false } })
  const account = await prisma.branchPaymentMethod.create({ data: { branchId: main.id, method: 'ACCOUNT' } })
  methodIds = { CASH: cash.id, TRANSFER: transfer.id, ACCOUNT: account.id }
})

afterAll(async () => {
  await cleanup()
})

describe('same payment methods for every branch (M16)', () => {
  beforeEach(async () => {
    await setPerBranch(false)
  })

  it("lists the main branch's methods at a branch without its own", async () => {
    expect(await listedTypes(northBranchId)).toEqual(['CASH'])
  })

  it("accepts a main-branch method for an order at another branch", async () => {
    const snapshot = await find(methodIds.CASH, northBranchId)
    expect(snapshot?.branchPaymentMethodId).toBe(methodIds.CASH)
  })
})

describe('payment methods per branch', () => {
  beforeEach(async () => {
    await setPerBranch(true)
  })

  it("doesn't borrow the main branch's methods", async () => {
    expect(await listedTypes(northBranchId)).toEqual([])
    expect(await find(methodIds.CASH, northBranchId)).toBeNull()
  })

  it('keeps using the branch’s own methods', async () => {
    expect(await listedTypes(mainBranchId)).toEqual(['CASH'])
    expect((await find(methodIds.CASH, mainBranchId))?.method).toBe('CASH')
  })
})

describe('what the storefront never offers (M15)', () => {
  beforeEach(async () => {
    await setPerBranch(false)
  })

  it('a method hidden from the storefront is neither listed nor accepted', async () => {
    expect(await listedTypes(mainBranchId)).not.toContain('TRANSFER')
    expect(await find(methodIds.TRANSFER, mainBranchId)).toBeNull()
  })

  it('cuenta corriente is neither listed nor accepted, even when enabled', async () => {
    expect(await listedTypes(mainBranchId)).not.toContain('ACCOUNT')
    expect(await find(methodIds.ACCOUNT, mainBranchId)).toBeNull()
  })
})

describe('the branch panel saves "Mostrar en la tienda" (M15)', () => {
  it('keeps showInStorefront as sent, and defaults to shown', async () => {
    const base = {
      isEnabled: true,
      surchargeType: 'PERCENTAGE' as const,
      surchargeValue: 0,
      posShowCollectionCard: true,
      posShowShareButtons: true,
      posShowQr: true,
      posShowBrands: true,
    }
    await updateBranchPaymentMethodsData(northBranchId, storeId, [
      { ...base, method: 'CASH', showInStorefront: false },
      { ...base, method: 'CARD' },
    ])

    const rows = await prisma.branchPaymentMethod.findMany({ where: { branchId: northBranchId }, select: { method: true, showInStorefront: true } })
    expect(Object.fromEntries(rows.map((r) => [r.method, r.showInStorefront]))).toEqual({ CASH: false, CARD: true })

    await prisma.branchPaymentMethod.deleteMany({ where: { branchId: northBranchId } })
  })
})
