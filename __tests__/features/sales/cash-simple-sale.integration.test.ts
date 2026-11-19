/**
 * A simple product sold in cash at the POS — Integration Tests (scenario review 2026-10-30)
 *
 * End to end, the everyday sale: one product, paid in cash at the counter,
 * picked up on the spot. Checks everything that sale touches together:
 * price and campaigns (single, combinable, products without promotions, a
 * campaign that ended meanwhile), tax, cash change, stock and its movement,
 * branches, online reservations, expiry lots, order states, a refund and a
 * double submit.
 *
 * Against the real dev DB, with real POS sales.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'cash-simple-sale-test@example.com'

let userId: string
let storeId: string
let centroId: string
let norteId: string
let remera: { productId: string; variantId: string }
let sinPromo: { productId: string; variantId: string }
let yogur: { productId: string; variantId: string }

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store: owner } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: owner } } })
  await prisma.productBatch.deleteMany({ where: { store: owner } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: owner } })
  await prisma.saleEvent.deleteMany({ where: { store: owner } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: owner } } })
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

async function stockAt(variantId: string, branchId = centroId) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

async function setStock(variantId: string, quantity: number, branchId = centroId) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

/** Lots of the yogur at Centro; its stock is set to their sum (the invariant). */
async function setYogurLots(lots: Array<{ quantity: number; expiresInDays: number }>) {
  await prisma.batchConsumption.deleteMany({ where: { variantId: yogur.variantId } })
  await prisma.productBatch.deleteMany({ where: { variantId: yogur.variantId } })
  const created = []
  for (const lot of lots) {
    created.push(
      await prisma.productBatch.create({
        data: {
          storeId,
          productId: yogur.productId,
          variantId: yogur.variantId,
          branchId: centroId,
          quantity: lot.quantity,
          expiryDate: daysFromNow(lot.expiresInDays),
          receivedAt: daysFromNow(-30),
        },
      }),
    )
  }
  await setStock(yogur.variantId, lots.reduce((sum, lot) => sum + lot.quantity, 0))
  return created
}

async function lotQuantities(lots: Array<{ id: string }>) {
  const rows = await prisma.productBatch.findMany({ where: { id: { in: lots.map((l) => l.id) } } })
  return lots.map((l) => rows.find((r) => r.id === l.id)?.quantity)
}

/** A cash sale of `quantity` units of `product` at Centro, picked up on the spot. */
function sellCash(product: { productId: string; variantId: string }, quantity: number, cash: number, overrides: Partial<PosOrderInput> = {}) {
  return createPosOrderService(userId, {
    storeId,
    branchId: centroId,
    items: [{ ...product, quantity, price: 0 }],
    payments: [{ method: 'CASH', amount: cash }],
    ...overrides,
  })
}

async function createCampaign(data: { name: string; value: number; scope: 'ALL_STORE' | 'SPECIFIC_PRODUCTS'; combinable?: boolean; productId?: string; discountType?: 'PERCENTAGE' | 'FIXED_PRICE' }) {
  return prisma.saleEvent.create({
    data: {
      storeId,
      name: data.name,
      discountType: data.discountType ?? 'PERCENTAGE',
      value: data.value,
      scope: data.scope,
      combinable: data.combinable ?? false,
      startAt: daysFromNow(-1),
      ...(data.productId ? { saleEventProducts: { create: [{ productId: data.productId }] } } : {}),
    },
  })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cash-simple-sale', supabaseId: 'cash-simple-sale' } })
  const store = await prisma.store.create({ data: { name: 'Venta Simple', subdomain: 'cash-simple-sale-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }, { branchId: norte.id, method: 'CASH' }] })

  const createProduct = async (name: string, sku: string, price: number, extra: { allowPromotions?: boolean; tracksExpiry?: boolean } = {}) => {
    const product = await prisma.product.create({
      data: { status: 'ACTIVE', name, slug: `${sku.toLowerCase()}-cash-simple`, storeId: store.id, trackInventory: true, ...extra },
    })
    const variant = await prisma.productVariant.create({ data: { sku, price, productId: product.id, storeId: product.storeId, trackInventory: true } })
    return { productId: product.id, variantId: variant.id }
  }

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  remera = await createProduct('Remera', 'CS-REMERA', 1000)
  sinPromo = await createProduct('Sin promo', 'CS-SINPROMO', 1000, { allowPromotions: false })
  yogur = await createProduct('Yogur', 'CS-YOGUR', 100, { tracksExpiry: true })
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.saleEvent.deleteMany({ where: { storeId } })
  await prisma.store.update({ where: { id: storeId }, data: { taxRate: 0 } })
  await setStock(remera.variantId, 10)
  await setStock(sinPromo.variantId, 10)
  await setStock(remera.variantId, 0, norteId)
})

describe('the plain sale', () => {
  it('charges the list price, keeps the change apart and completes on the spot', async () => {
    const sale = await sellCash(remera, 1, 1500)

    expect(sale.total).toBe(1000)
    expect(sale.paymentStatus).toBe('PAID')
    expect(sale.lifecycleStatus).toBe('COMPLETED')

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: sale.orderId },
      include: { payments: true, items: true, fulfillments: true },
    })
    expect(order.paidTotal.toNumber()).toBe(1000)
    expect(order.subtotal.toNumber()).toBe(1000)
    expect(order.discountTotal.toNumber()).toBe(0)
    expect(order.payments).toHaveLength(1)
    expect(order.payments[0].method).toBe('CASH')
    expect(order.payments[0].status).toBe('CAPTURED')
    expect(order.payments[0].amount.toNumber()).toBe(1000)
    expect(order.payments[0].metadata).toEqual({ tendered: 1500, change: 500 })
    expect(order.items[0].unitPrice.toNumber()).toBe(1000)
    expect(order.items[0].lineTotal.toNumber()).toBe(1000)
    expect(order.items[0].productNameSnapshot).toBe('Remera')
    expect(order.fulfillments[0].status).toBe('COMPLETED')
    expect(order.fulfillments[0].pickupStatus).toBe('PICKED_UP')
    expect(order.fulfillments[0].branchId).toBe(centroId)
  })

  it('takes one unit out of the selling branch and records the movement', async () => {
    const sale = await sellCash(remera, 2, 2000)

    expect(await stockAt(remera.variantId)).toBe(8)
    expect(await stockAt(remera.variantId, norteId)).toBe(0)
    const movements = await prisma.inventoryMovement.findMany({ where: { orderId: sale.orderId } })
    expect(movements.map((m) => [m.type, m.branchId, m.quantityDelta])).toEqual([['SALE_DEDUCT', centroId, -2]])
  })

  it('rejects cash that does not cover the total, and leaves nothing behind', async () => {
    expect(await rejectionOf(sellCash(remera, 1, 900))).toBe(ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT)
    expect(await stockAt(remera.variantId)).toBe(10)
    expect(await prisma.order.count({ where: { storeId, total: 1000, paidTotal: 0 } })).toBe(0)
  })

  it('a double submit with the same reference creates one sale and deducts once', async () => {
    const clientReferenceId = crypto.randomUUID()
    const [first, second] = await Promise.all([
      sellCash(remera, 1, 1000, { clientReferenceId }),
      sellCash(remera, 1, 1000, { clientReferenceId }),
    ])

    expect(first.orderId).toBe(second.orderId)
    expect(await stockAt(remera.variantId)).toBe(9)
  })
})

describe('price, campaigns and tax', () => {
  it('applies the best campaign when they do not combine', async () => {
    await createCampaign({ name: 'Toda la tienda 10%', value: 10, scope: 'ALL_STORE' })
    await createCampaign({ name: 'Remera 20%', value: 20, scope: 'SPECIFIC_PRODUCTS', productId: remera.productId })

    const sale = await sellCash(remera, 1, 1000)
    expect(sale.total).toBe(800)
    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId }, include: { items: true } })
    expect(order.discountTotal.toNumber()).toBe(200)
    expect(order.items[0].price.toNumber()).toBe(800)
  })

  it('chains the campaigns marked as combinable (D1)', async () => {
    await createCampaign({ name: 'Toda la tienda 10%', value: 10, scope: 'ALL_STORE', combinable: true })
    await createCampaign({ name: 'Remera 20%', value: 20, scope: 'SPECIFIC_PRODUCTS', productId: remera.productId, combinable: true })

    const sale = await sellCash(remera, 1, 1000)
    expect(sale.total).toBe(720)
  })

  it('never discounts a product that does not allow promotions', async () => {
    await createCampaign({ name: 'Toda la tienda 10%', value: 10, scope: 'ALL_STORE' })
    const sale = await sellCash(sinPromo, 1, 1000)
    expect(sale.total).toBe(1000)
  })

  it('stops a sale whose campaign ended after the cart was built', async () => {
    const campaign = await createCampaign({ name: 'Remera 20%', value: 20, scope: 'SPECIFIC_PRODUCTS', productId: remera.productId })
    await prisma.saleEvent.update({ where: { id: campaign.id }, data: { status: 'PAUSED' } })

    const error = await rejectionOf(
      sellCash(remera, 1, 800, {
        items: [{ ...remera, quantity: 1, price: 0, expectedUnitPrice: 800, expectedSaleEventIds: [campaign.id] }],
        expectedTotal: 800,
      }),
    )
    expect(error).toBe(ORDER_ERROR_MESSAGES.PROMO_ENDED)
    expect(await stockAt(remera.variantId)).toBe(10)
  })

  it('adds the store tax on what the products cost after the campaign', async () => {
    await prisma.store.update({ where: { id: storeId }, data: { taxRate: 21 } })
    await createCampaign({ name: 'Remera 20%', value: 20, scope: 'SPECIFIC_PRODUCTS', productId: remera.productId })

    const sale = await sellCash(remera, 1, 1000)
    expect(sale.total).toBe(968)
    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId }, include: { payments: true } })
    expect(order.taxTotal.toNumber()).toBe(168)
    expect(order.payments[0].metadata).toEqual({ tendered: 1000, change: 32 })
  })
})

describe('branches and other orders', () => {
  it('a branch without stock of its own cannot sell it, even if another branch has', async () => {
    expect(
      await rejectionOf(sellCash(remera, 1, 1000, { branchId: norteId })),
    ).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    expect(await stockAt(remera.variantId)).toBe(10)
  })

  it('never sells the units an online order is holding', async () => {
    await setStock(remera.variantId, 2)
    await createStorefrontOrderService(null, {
      storeId,
      branchId: centroId,
      items: [{ ...remera, quantity: 2 }],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
    })

    expect(await rejectionOf(sellCash(remera, 1, 1000))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    expect(await stockAt(remera.variantId)).toBe(2)
  })
})

describe('expiry lots', () => {
  it('takes the lot that expires first, never the expired one unless the cashier agrees', async () => {
    const [soon, later, expired] = await setYogurLots([
      { quantity: 1, expiresInDays: 5 },
      { quantity: 2, expiresInDays: 20 },
      { quantity: 1, expiresInDays: -2 },
    ])

    await sellCash(yogur, 2, 200)
    expect(await lotQuantities([soon, later, expired])).toEqual([0, 1, 1])
    expect(await stockAt(yogur.variantId)).toBe(2)

    const error = await rejectionOf(sellCash(yogur, 2, 200))
    expect(error).toBe(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)
    expect(await lotQuantities([soon, later, expired])).toEqual([0, 1, 1])

    await sellCash(yogur, 2, 200, { confirmExpiredVariantIds: [yogur.variantId] })
    expect(await lotQuantities([soon, later, expired])).toEqual([0, 0, 0])
    expect(await stockAt(yogur.variantId)).toBe(0)
  })
})

describe('after the sale', () => {
  it('a cash refund of one unit returns it to stock and leaves the sale partially refunded', async () => {
    const sale = await sellCash(remera, 2, 2000)
    const [line] = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })

    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(1000),
      actorUserId: userId,
      items: [{ orderItemId: line.id, quantity: 1 }],
      returnToStock: true,
    })

    expect(await stockAt(remera.variantId)).toBe(9)
    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } })
    expect(order.paymentStatus).toBe('PARTIALLY_REFUNDED')
    expect(order.lifecycleStatus).toBe('COMPLETED')
    expect(
      await rejectionOf(
        createOrderRefundService({ orderId: sale.orderId, amount: new Prisma.Decimal(1500), actorUserId: userId, items: [] }),
      ),
    ).toBe(ORDER_ERROR_MESSAGES.REFUND_EXCEEDS_REFUNDABLE_BALANCE)
  })
})
