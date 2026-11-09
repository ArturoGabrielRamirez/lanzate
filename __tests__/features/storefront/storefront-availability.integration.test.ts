/**
 * Online availability — Integration Tests
 * (sales-full-audit-2026-10-28.md, M25)
 *
 * getStorefrontAvailabilityData is the one number the grid, the product page,
 * "Add to cart" and the cart read, so they agree with the checkout:
 * - `total` (shown): sellable units summed across the store's active branches
 *   that take orders — stock minus live reservations, held lots and expired lots;
 * - `maxPerOrder` (the cart cap): the largest single branch, since an order
 *   ships from one;
 * - untracked variants are unlimited; other stores' variants are left out.
 *
 * Also: "Retiro" off doesn't stop the branch's own POS counter sale, while an
 * online pickup there is still rejected.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { getStorefrontAvailabilityData } from '@/features/storefront/orders/data/get-storefront-availability.data'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'storefront-availability-test@example.com'
const OTHER_OWNER_EMAIL = 'storefront-availability-other@example.com'

type Line = { productId: string; variantId: string }

let userId: string
let storeId: string
let centroId: string
let norteId: string
let surId: string
let remera: Line
let yogur: Line
let servicio: Line
let otherStoreVariantId: string

async function cleanup() {
  for (const email of [OWNER_EMAIL, OTHER_OWNER_EMAIL]) {
    const owner = { owner: { email } }
    const where = { order: { store: owner } }
    await prisma.inventoryReservation.deleteMany({ where })
    await prisma.batchConsumption.deleteMany({ where: { batch: { store: owner } } })
    await prisma.productBatch.deleteMany({ where: { store: owner } })
    await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
    await prisma.orderEvent.deleteMany({ where })
    await prisma.orderPayment.deleteMany({ where })
    await prisma.orderItem.deleteMany({ where })
    await prisma.orderFulfillment.deleteMany({ where })
    await prisma.order.deleteMany({ where: { store: owner } })
    await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
    await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
    await prisma.product.deleteMany({ where: { store: owner } })
    await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: owner } } })
    await prisma.branch.deleteMany({ where: { store: owner } })
    await prisma.store.deleteMany({ where: owner })
    await prisma.user.deleteMany({ where: { email } })
  }
}

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

async function setStock(line: Line, branchId: string, quantity: number, lowStockThreshold = 5) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: line.variantId, branchId } },
    create: { variantId: line.variantId, branchId, quantity, lowStockThreshold },
    update: { quantity, lowStockThreshold },
  })
}

async function reserveOnline(line: Line, branchId: string, quantity: number) {
  return createStorefrontOrderService(null, {
    storeId,
    branchId,
    items: [{ ...line, quantity }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
  })
}

/** Awaits a call and returns its error message, or null. Never use expect().rejects here (bun + Prisma hang). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

async function availabilityOf(line: Line) {
  return (await getStorefrontAvailabilityData([line.variantId], storeId))[line.variantId]
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'sf-availability', supabaseId: 'sf-availability' } })
  const store = await prisma.store.create({ data: { name: 'Disponible', subdomain: 'storefront-availability-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  const sur = await prisma.branch.create({ data: { name: 'Sur', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }, { branchId: norte.id, method: 'CASH' }] })

  const createProduct = async (name: string, sku: string, opts: { tracksExpiry?: boolean; trackInventory?: boolean } = {}) => {
    const product = await prisma.product.create({
      data: {
        status: 'ACTIVE',
        name,
        slug: `${sku.toLowerCase()}-sf-availability`,
        storeId: store.id,
        trackInventory: opts.trackInventory ?? true,
        tracksExpiry: opts.tracksExpiry ?? false,
      },
    })
    const variant = await prisma.productVariant.create({ data: { sku, price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })
    return { productId: product.id, variantId: variant.id }
  }

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  surId = sur.id
  remera = await createProduct('Remera', 'SFA-REMERA')
  yogur = await createProduct('Yogur', 'SFA-YOGUR', { tracksExpiry: true })
  servicio = await createProduct('Servicio', 'SFA-SERVICIO', { trackInventory: false })

  const otherUser = await prisma.user.create({ data: { email: OTHER_OWNER_EMAIL, username: 'sf-availability-other', supabaseId: 'sf-availability-other' } })
  const otherStore = await prisma.store.create({ data: { name: 'Otra', subdomain: 'storefront-availability-other', ownerId: otherUser.id } })
  const otherBranch = await prisma.branch.create({ data: { name: 'Otra', storeId: otherStore.id, isMain: true } })
  const otherProduct = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Ajeno', slug: 'ajeno-sf-availability', storeId: otherStore.id, trackInventory: true },
  })
  const otherVariant = await prisma.productVariant.create({ data: { sku: 'SFA-AJENO', price: 100, productId: otherProduct.id, storeId: otherProduct.storeId, trackInventory: true } })
  await prisma.variantInventory.create({ data: { variantId: otherVariant.id, branchId: otherBranch.id, quantity: 50 } })
  otherStoreVariantId = otherVariant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
  await prisma.productBatch.deleteMany({ where: { storeId } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { storeId } } } })
  await prisma.branch.updateMany({ where: { storeId }, data: { deletedAt: null, supportsPickup: true, supportsDelivery: false } })
})

describe('total and per-order cap', () => {
  it('stock only at a branch that is not the main one still counts', async () => {
    await setStock(remera, norteId, 3)

    expect(await availabilityOf(remera)).toMatchObject({ tracked: true, total: 3, maxPerOrder: 3 })
  })

  it('shows the sum across branches, but one order takes at most the largest branch', async () => {
    await setStock(remera, centroId, 2)
    await setStock(remera, norteId, 1)

    expect(await availabilityOf(remera)).toMatchObject({ total: 3, maxPerOrder: 2 })
  })

  it('uses the highest low-stock threshold among the branches', async () => {
    await setStock(remera, centroId, 2, 3)
    await setStock(remera, norteId, 1, 8)

    expect(await availabilityOf(remera)).toMatchObject({ lowStockThreshold: 8 })
  })

  it('is 0 / 0 when no branch has stock', async () => {
    expect(await availabilityOf(remera)).toMatchObject({ tracked: true, total: 0, maxPerOrder: 0 })
  })
})

describe('what is not sellable', () => {
  it('a live reservation is subtracted; an expired one is not', async () => {
    await setStock(remera, centroId, 5)
    const order = await reserveOnline(remera, centroId, 2)

    expect(await availabilityOf(remera)).toMatchObject({ total: 3, maxPerOrder: 3 })

    await prisma.inventoryReservation.updateMany({ where: { orderId: order.orderId, order: { storeId } }, data: { expiresAt: daysFromNow(-1) } })
    expect(await availabilityOf(remera)).toMatchObject({ total: 5, maxPerOrder: 5 })
  })

  it('held and expired lots are subtracted', async () => {
    const lot = (quantity: number, expiryDays: number, held = false) =>
      prisma.productBatch.create({
        data: {
          storeId,
          productId: yogur.productId,
          variantId: yogur.variantId,
          branchId: centroId,
          quantity,
          expiryDate: daysFromNow(expiryDays),
          receivedAt: daysFromNow(-10),
          holdStatus: held ? 'PENDING_CREDIT' : null,
        },
      })
    await lot(4, 20)
    await lot(2, -3)
    await lot(3, 20, true)
    await setStock(yogur, centroId, 9)

    expect(await availabilityOf(yogur)).toMatchObject({ total: 4, maxPerOrder: 4 })
  })

  it('an archived branch does not count', async () => {
    await setStock(remera, centroId, 1)
    await setStock(remera, surId, 10)
    await prisma.branch.update({ where: { id: surId }, data: { deletedAt: new Date() } })

    expect(await availabilityOf(remera)).toMatchObject({ total: 1, maxPerOrder: 1 })
  })

  it('a branch with neither pickup nor delivery does not count', async () => {
    await setStock(remera, centroId, 1)
    await setStock(remera, surId, 10)
    await prisma.branch.update({ where: { id: surId }, data: { supportsPickup: false, supportsDelivery: false } })

    expect(await availabilityOf(remera)).toMatchObject({ total: 1, maxPerOrder: 1 })
  })

  it('a branch with delivery only counts', async () => {
    await setStock(remera, surId, 4)
    await prisma.branch.update({ where: { id: surId }, data: { supportsPickup: false, supportsDelivery: true } })

    expect(await availabilityOf(remera)).toMatchObject({ total: 4, maxPerOrder: 4 })
  })
})

describe('scope', () => {
  it('a product that does not track stock is unlimited', async () => {
    expect(await availabilityOf(servicio)).toEqual({ tracked: false })
  })

  it("another store's variant is left out", async () => {
    const result = await getStorefrontAvailabilityData([remera.variantId, otherStoreVariantId], storeId)

    expect(Object.keys(result)).toEqual([remera.variantId])
  })
})

describe('a branch with "Retiro" off', () => {
  beforeEach(async () => {
    await prisma.branch.update({ where: { id: centroId }, data: { supportsPickup: false, supportsDelivery: true } })
  })

  it('still sells at its own POS counter', async () => {
    await setStock(remera, centroId, 5)

    const order = await createPosOrderService(userId, {
      storeId,
      branchId: centroId,
      fulfillmentType: 'PICKUP',
      items: [{ ...remera, quantity: 1, price: 100 }],
      payments: [{ method: 'CASH', amount: 100 }],
    })

    expect(order.orderId).toBeTruthy()
  })

  it('rejects an online order picked up there', async () => {
    await setStock(remera, centroId, 5)

    expect(await rejectionOf(reserveOnline(remera, centroId, 1))).toBe(ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID)
  })
})
