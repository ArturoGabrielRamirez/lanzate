/**
 * Turning expiry tracking on — Integration Tests
 * (docs/inventory-batches-expiry.md hallazgo 6, docs/branch-delete.md #99;
 * sales-full-audit-2026-10-28.md, A10)
 *
 * enableExpiryTrackingService refuses to turn tracking on while, at some
 * variant × branch, stock doesn't match what the lots add up to. Stock
 * without lots behind it would become undeclared stock (sales would take it
 * as good units and lots drift, M9). Before A10 a combination passed with ANY
 * lot, even one at 0, and stock 10 with a lot of 3 also passed.
 *
 * Replaces the old mock test, which described that weaker check and never
 * ran under bun (it used vi.mock). Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { enableExpiryTrackingService } from '@/features/product-expiry/services/enable-expiry-tracking.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'enable-expiry-tracking-test@example.com'

let storeId: string
let centroId: string
let norteId: string
let productId: string
let firstVariantId: string
let secondVariantId: string

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  await prisma.productBatch.deleteMany({ where: { store: owner } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
  await prisma.branch.deleteMany({ where: { store: owner } })
  await prisma.store.deleteMany({ where: owner })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** Awaits a call and returns its error message, or null. Never use expect().rejects here (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

async function setStock(variantId: string, branchId: string, quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

async function addLot(variantId: string, branchId: string, quantity: number) {
  await prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId, quantity, expiryDate: new Date('2027-01-31'), receivedAt: new Date() },
  })
}

async function enable() {
  return rejectionOf(enableExpiryTrackingService({ productId, storeId }))
}

async function tracksExpiry() {
  return (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).tracksExpiry
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'enable-expiry-tracking', supabaseId: 'enable-expiry-tracking' } })
  const store = await prisma.store.create({ data: { name: 'Activar vencimiento', subdomain: 'enable-expiry-tracking-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  const product = await prisma.product.create({ data: { status: 'ACTIVE', name: 'Leche', slug: 'leche-enable-expiry', storeId: store.id } })
  const first = await prisma.productVariant.create({ data: { sku: 'EET-ENTERA', price: 100, productId: product.id, storeId: product.storeId } })
  const second = await prisma.productVariant.create({ data: { sku: 'EET-DESCREMADA', price: 100, productId: product.id, storeId: product.storeId } })

  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  productId = product.id
  firstVariantId = first.id
  secondVariantId = second.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.product.update({ where: { id: productId }, data: { tracksExpiry: false } })
  await prisma.productBatch.deleteMany({ where: { productId } })
  await prisma.variantInventory.deleteMany({ where: { variant: { productId } } })
})

describe('enableExpiryTrackingService', () => {
  it('rejects a product of another store', async () => {
    expect(await rejectionOf(enableExpiryTrackingService({ productId, storeId: 'otra-tienda' }))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND)
  })

  it('turns on a product without stock', async () => {
    expect(await enable()).toBeNull()
    expect(await tracksExpiry()).toBe(true)
  })

  it('turns on when every stock row matches its lots', async () => {
    await setStock(firstVariantId, centroId, 5)
    await addLot(firstVariantId, centroId, 2)
    await addLot(firstVariantId, centroId, 3)
    await setStock(secondVariantId, centroId, 0)

    expect(await enable()).toBeNull()
    expect(await tracksExpiry()).toBe(true)
  })

  it('blocks stock with no lot behind it', async () => {
    await setStock(firstVariantId, centroId, 5)

    expect(await enable()).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK)
    expect(await tracksExpiry()).toBe(false)
  })

  it('blocks stock whose only lot is at 0', async () => {
    await setStock(firstVariantId, centroId, 5)
    await addLot(firstVariantId, centroId, 0)

    expect(await enable()).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK)
  })

  it('blocks stock that the lots do not add up to', async () => {
    await setStock(firstVariantId, centroId, 10)
    await addLot(firstVariantId, centroId, 3)

    expect(await enable()).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK)
  })

  it('blocks when only one variant × branch is off, even if the rest match', async () => {
    await setStock(firstVariantId, centroId, 3)
    await addLot(firstVariantId, centroId, 3)
    await setStock(secondVariantId, norteId, 2)

    expect(await enable()).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_HAS_UNTRACKED_STOCK)
    expect(await tracksExpiry()).toBe(false)
  })
})
