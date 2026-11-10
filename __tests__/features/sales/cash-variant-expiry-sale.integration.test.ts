/**
 * A product with variants and expiry lots sold in cash at the POS — Integration Tests (scenario review 2026-10-30)
 *
 * The companion of cash-simple-sale for a product that has variants AND
 * tracks expiry: each variant has its own lots, at each branch. Checks that
 * one cash sale keeps every variant's lots apart (nearest expiry first,
 * expired only with the cashier's OK, per variant), that campaigns on a
 * single variant price only that one, that the same variant on two lines
 * shares its lots, that online reservations keep their good units, that a
 * pickup at another branch takes that branch's lots, and that a refund puts
 * the units back into the lots they came from — stock always equal to SUM(lots).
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

const OWNER_EMAIL = 'cash-variant-expiry-sale-test@example.com'

type Line = { productId: string; variantId: string }

let userId: string
let storeId: string
let centroId: string
let norteId: string
let entera: Line
let descremada: Line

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

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

async function stockAt(variantId: string, branchId = centroId) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

async function lotSum(variantId: string, branchId = centroId) {
  const { _sum } = await prisma.productBatch.aggregate({ where: { variantId, branchId, quantity: { gt: 0 } }, _sum: { quantity: true } })
  return _sum.quantity ?? 0
}

/** Stock equals SUM(lots) for both variants at both branches. */
async function expectInvariant() {
  for (const variant of [entera, descremada]) {
    for (const branchId of [centroId, norteId]) {
      expect(await stockAt(variant.variantId, branchId)).toBe(await lotSum(variant.variantId, branchId))
    }
  }
}

/** Replaces a variant's lots at a branch; its stock is set to their sum (the invariant). */
async function setLots(variant: Line, lots: Array<{ quantity: number; expiresInDays: number }>, branchId = centroId) {
  await prisma.batchConsumption.deleteMany({ where: { variantId: variant.variantId, branchId } })
  await prisma.productBatch.deleteMany({ where: { variantId: variant.variantId, branchId } })
  const created = []
  for (const lot of lots) {
    created.push(
      await prisma.productBatch.create({
        data: {
          storeId,
          productId: variant.productId,
          variantId: variant.variantId,
          branchId,
          quantity: lot.quantity,
          expiryDate: daysFromNow(lot.expiresInDays),
          receivedAt: daysFromNow(-30),
        },
      }),
    )
  }
  const quantity = lots.reduce((sum, lot) => sum + lot.quantity, 0)
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: variant.variantId, branchId } },
    create: { variantId: variant.variantId, branchId, quantity },
    update: { quantity },
  })
  return created
}

async function lotQuantities(lots: Array<{ id: string }>) {
  const rows = await prisma.productBatch.findMany({ where: { id: { in: lots.map((l) => l.id) } } })
  return lots.map((l) => rows.find((r) => r.id === l.id)?.quantity)
}

/** A cash sale at Centro, picked up on the spot. */
function sellCash(lines: Array<Line & { quantity: number }>, cash: number, overrides: Partial<PosOrderInput> = {}) {
  return createPosOrderService(userId, {
    storeId,
    branchId: centroId,
    items: lines.map((line) => ({ ...line, price: 0 })),
    payments: [{ method: 'CASH', amount: cash }],
    ...overrides,
  })
}

async function consumptionsOf(orderId: string) {
  const items = await prisma.orderItem.findMany({ where: { orderId }, select: { id: true } })
  return prisma.batchConsumption.findMany({ where: { orderItemId: { in: items.map((i) => i.id) } } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'cash-variant-expiry', supabaseId: 'cash-variant-expiry' } })
  const store = await prisma.store.create({ data: { name: 'Variantes y Lotes', subdomain: 'cash-variant-expiry-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }, { branchId: norte.id, method: 'CASH' }] })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Leche', slug: 'leche-cash-variant-expiry', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const enteraV = await prisma.productVariant.create({ data: { sku: 'CVE-ENTERA', price: 1000, productId: product.id, storeId: product.storeId, trackInventory: true } })
  const descremadaV = await prisma.productVariant.create({ data: { sku: 'CVE-DESCREMADA', price: 1200, productId: product.id, storeId: product.storeId, trackInventory: true } })

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  entera = { productId: product.id, variantId: enteraV.id }
  descremada = { productId: product.id, variantId: descremadaV.id }
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.saleEvent.deleteMany({ where: { storeId } })
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
  for (const variant of [entera, descremada]) {
    await setLots(variant, [], centroId)
    await setLots(variant, [], norteId)
  }
})

describe('one sale, two variants', () => {
  it('takes each variant from its own lots, nearest expiry first, and keeps the change apart', async () => {
    const [enteraSoon, enteraLater] = await setLots(entera, [{ quantity: 2, expiresInDays: 5 }, { quantity: 3, expiresInDays: 20 }])
    const [descSoon, descLater] = await setLots(descremada, [{ quantity: 1, expiresInDays: 3 }, { quantity: 4, expiresInDays: 30 }])
    const [enteraNorte] = await setLots(entera, [{ quantity: 5, expiresInDays: 10 }], norteId)

    const sale = await sellCash([{ ...entera, quantity: 3 }, { ...descremada, quantity: 2 }], 10000)

    expect(sale.total).toBe(5400)
    expect(sale.paymentStatus).toBe('PAID')
    expect(sale.lifecycleStatus).toBe('COMPLETED')
    expect(await lotQuantities([enteraSoon, enteraLater, descSoon, descLater, enteraNorte])).toEqual([0, 2, 0, 3, 5])
    await expectInvariant()

    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId }, include: { payments: true, items: true, events: true } })
    expect(order.payments.map((p) => [p.method, p.amount.toNumber(), p.metadata])).toEqual([['CASH', 5400, { tendered: 10000, change: 4600 }]])
    expect(order.events.some((e) => e.type === 'NOTE_ADDED')).toBe(false)

    const enteraItem = order.items.find((i) => i.variantId === entera.variantId)!
    const descItem = order.items.find((i) => i.variantId === descremada.variantId)!
    const consumed = await consumptionsOf(sale.orderId)
    const byItem = (itemId: string) =>
      consumed.filter((c) => c.orderItemId === itemId).map((c) => [c.batchId, c.quantityDelta]).sort()
    expect(byItem(enteraItem.id)).toEqual([[enteraLater.id, 1], [enteraSoon.id, 2]].sort())
    expect(byItem(descItem.id)).toEqual([[descLater.id, 1], [descSoon.id, 1]].sort())

    const movements = await prisma.inventoryMovement.findMany({ where: { orderId: sale.orderId } })
    expect(movements.map((m) => [m.orderItemId, m.branchId, m.quantityDelta]).sort()).toEqual(
      [[enteraItem.id, centroId, -3], [descItem.id, centroId, -2]].sort(),
    )
  })

  it('a variant without lots at this branch cannot be sold, even if its sibling or another branch has', async () => {
    await setLots(entera, [{ quantity: 5, expiresInDays: 10 }])
    await setLots(descremada, [{ quantity: 5, expiresInDays: 10 }], norteId)

    expect(await rejectionOf(sellCash([{ ...descremada, quantity: 1 }], 1200))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    await expectInvariant()
  })
})

describe('campaigns', () => {
  it('a campaign on one variant prices only that variant, and chains with a combinable store-wide one', async () => {
    await setLots(entera, [{ quantity: 5, expiresInDays: 10 }])
    await setLots(descremada, [{ quantity: 5, expiresInDays: 10 }])
    await prisma.saleEvent.create({
      data: { storeId, name: 'Toda la tienda 10%', discountType: 'PERCENTAGE', value: 10, scope: 'ALL_STORE', combinable: true, startAt: daysFromNow(-1) },
    })
    await prisma.saleEvent.create({
      data: {
        storeId,
        name: 'Descremada 20%',
        discountType: 'PERCENTAGE',
        value: 20,
        scope: 'SPECIFIC_PRODUCTS',
        combinable: true,
        startAt: daysFromNow(-1),
        saleEventVariants: { create: [{ variantId: descremada.variantId }] },
      },
    })

    const sale = await sellCash([{ ...entera, quantity: 1 }, { ...descremada, quantity: 1 }], 2000)

    // Entera: 1000 × 0.9 = 900 · Descremada: 1200 × 0.9 × 0.8 = 864
    expect(sale.total).toBe(1764)
    const items = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })
    expect(items.find((i) => i.variantId === entera.variantId)!.price.toNumber()).toBe(900)
    expect(items.find((i) => i.variantId === descremada.variantId)!.price.toNumber()).toBe(864)
    await expectInvariant()
  })
})

describe('expired lots', () => {
  it('the same variant on two lines shares its good lots before asking about expired ones', async () => {
    const [good, expired] = await setLots(entera, [{ quantity: 2, expiresInDays: 5 }, { quantity: 1, expiresInDays: -2 }])

    await sellCash([{ ...entera, quantity: 1 }, { ...entera, quantity: 1 }], 2000)
    expect(await lotQuantities([good, expired])).toEqual([0, 1])

    expect(await rejectionOf(sellCash([{ ...entera, quantity: 1 }], 1000))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)
    await expectInvariant()
  })

  it('the cashier confirms expired units per variant: confirming one does not sell the other', async () => {
    const [enteraExpired] = await setLots(entera, [{ quantity: 1, expiresInDays: -2 }])
    const [descExpired] = await setLots(descremada, [{ quantity: 1, expiresInDays: -2 }])
    const lines = [{ ...entera, quantity: 1 }, { ...descremada, quantity: 1 }]

    expect(await rejectionOf(sellCash(lines, 2200, { confirmExpiredVariantIds: [entera.variantId] }))).toBe(
      ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED,
    )
    expect(await lotQuantities([enteraExpired, descExpired])).toEqual([1, 1])

    const sale = await sellCash(lines, 2200, { confirmExpiredVariantIds: [entera.variantId, descremada.variantId] })
    expect(await lotQuantities([enteraExpired, descExpired])).toEqual([0, 0])
    const note = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: sale.orderId, type: 'NOTE_ADDED' } })
    expect((note.metadata as { stockWarnings: Array<{ code: string }> }).stockWarnings.map((w) => w.code)).toEqual([
      'EXPIRED_UNITS_SOLD',
      'EXPIRED_UNITS_SOLD',
    ])
    await expectInvariant()
  })

  it('never takes the good units an online order of that variant is holding', async () => {
    const [good, expired] = await setLots(entera, [{ quantity: 2, expiresInDays: 5 }, { quantity: 1, expiresInDays: -2 }])
    await setLots(descremada, [{ quantity: 3, expiresInDays: 5 }])
    await createStorefrontOrderService(null, {
      storeId,
      branchId: centroId,
      items: [{ ...entera, quantity: 2 }],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
    })

    // The sibling variant is not affected by the reservation
    await sellCash([{ ...descremada, quantity: 3 }], 3600)

    expect(await rejectionOf(sellCash([{ ...entera, quantity: 1 }], 1000))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)
    await sellCash([{ ...entera, quantity: 1 }], 1000, { confirmExpiredVariantIds: [entera.variantId] })
    expect(await lotQuantities([good, expired])).toEqual([2, 0])
    expect(await rejectionOf(sellCash([{ ...entera, quantity: 1 }], 1000, { confirmExpiredVariantIds: [entera.variantId] }))).toBe(
      ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK,
    )
    await expectInvariant()
  })
})

describe('branches', () => {
  it('a pickup at another branch takes that branch’s lots of each variant', async () => {
    const [centroLot] = await setLots(entera, [{ quantity: 5, expiresInDays: 5 }])
    const [norteSoon, norteLater] = await setLots(entera, [{ quantity: 1, expiresInDays: 5 }, { quantity: 4, expiresInDays: 15 }], norteId)

    const sale = await sellCash([{ ...entera, quantity: 2 }], 2000, { fulfillmentType: 'PICKUP', pickupBranchId: norteId })

    expect(await lotQuantities([centroLot, norteSoon, norteLater])).toEqual([5, 0, 3])
    const consumed = await consumptionsOf(sale.orderId)
    expect(consumed.every((c) => c.branchId === norteId)).toBe(true)
    await expectInvariant()
  })
})

describe('after the sale', () => {
  it('a cash refund puts each unit back into the lot it came from, per variant', async () => {
    const [enteraSoon, enteraLater] = await setLots(entera, [{ quantity: 2, expiresInDays: 5 }, { quantity: 3, expiresInDays: 20 }])
    const [descLot] = await setLots(descremada, [{ quantity: 4, expiresInDays: 30 }])
    const sale = await sellCash([{ ...entera, quantity: 3 }, { ...descremada, quantity: 2 }], 5400)
    const items = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })
    const enteraItem = items.find((i) => i.variantId === entera.variantId)!
    const descItem = items.find((i) => i.variantId === descremada.variantId)!

    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(1200),
      actorUserId: userId,
      items: [{ orderItemId: descItem.id, quantity: 1 }],
      returnToStock: true,
    })
    expect(await lotQuantities([enteraSoon, enteraLater, descLot])).toEqual([0, 2, 3])
    await expectInvariant()

    await createOrderRefundService({
      orderId: sale.orderId,
      amount: new Prisma.Decimal(3000),
      actorUserId: userId,
      items: [{ orderItemId: enteraItem.id, quantity: 3 }],
      returnToStock: true,
    })
    expect(await lotQuantities([enteraSoon, enteraLater, descLot])).toEqual([2, 3, 3])
    await expectInvariant()

    const order = await prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } })
    expect(order.paymentStatus).toBe('PARTIALLY_REFUNDED')
  })
})
