/**
 * Stock without a lot, and fixing stock ↔ lots gaps — Integration Tests
 * (sales-full-audit-2026-10-28.md, M9 and its "mostrar el desfase" note — bloque 2)
 *
 * - A sale takes stock without a lot after the good lots and before any
 *   expired one: those units were counted as good when deciding whether to
 *   ask the cashier, so expired lots are only touched when really needed.
 * - Online reservations still keep their units, lots or no lots.
 * - getStockLotGapsData lists every variant × branch where stock and lots
 *   don't match; Vencimientos and the variant detail show them.
 * - "Cargar como lote" gives stock without a lot an expiry date without
 *   adding stock; "Igualar el stock a los lotes" sets stock to the lots, with
 *   a movement, rejecting stale numbers and never going below reservations.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { BATCH_STOCK_MOVEMENT_REASONS } from '@/features/product-expiry/constants'
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { getProductsWithExpiryTrackingData } from '@/features/product-expiry/data/get-products-with-expiry-tracking.data'
import { getStockLotGapsData } from '@/features/product-expiry/data/get-stock-lot-gaps.data'
import { declareUntrackedStockService } from '@/features/product-expiry/services/declare-untracked-stock.service'
import { reconcileStockToLotsService } from '@/features/product-expiry/services/reconcile-stock-to-lots.service'
import { getVariantAdminDetailData } from '@/features/products/data/get-variant-admin-detail.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'stock-lot-gaps-test@example.com'

let userId: string
let storeId: string
let centroId: string
let norteId: string
let productId: string
let entera: string
let descremada: string
let sinVencimiento: { productId: string; variantId: string }

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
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
  await prisma.variantAttributeValue.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.productAttribute.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
  await prisma.storeAttributeDefinition.deleteMany({ where: { store: owner } })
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

async function setStock(variantId: string, quantity: number, branchId = centroId) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

async function stockAt(variantId: string, branchId = centroId) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

/** A lot written straight to the DB, without touching stock — tests set stock apart to build gaps. */
async function addLot(variantId: string, quantity: number, expiresInDays: number, branchId = centroId) {
  return prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId, quantity, expiryDate: daysFromNow(expiresInDays), receivedAt: daysFromNow(-10) },
  })
}

async function lotQuantity(batchId: string) {
  return (await prisma.productBatch.findUniqueOrThrow({ where: { id: batchId } })).quantity
}

function sellEntera(quantity: number, extra: { confirmExpiredVariantIds?: string[] } = {}) {
  return createPosOrderService(userId, {
    storeId,
    branchId: centroId,
    items: [{ productId, variantId: entera, quantity, price: 100 }],
    payments: [{ method: 'CASH', amount: quantity * 100 }],
    ...extra,
  })
}

async function stockWarningsOf(orderId: string) {
  const events = await prisma.orderEvent.findMany({ where: { orderId, type: 'NOTE_ADDED' } })
  return events.flatMap((e) => (e.metadata as { stockWarnings?: Array<{ code: string; quantity: number }> } | null)?.stockWarnings ?? [])
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'stock-lot-gaps', supabaseId: 'stock-lot-gaps' } })
  const store = await prisma.store.create({ data: { name: 'Desfases', subdomain: 'stock-lot-gaps-test', ownerId: user.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: centro.id, method: 'CASH' }] })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Leche', slug: 'leche-stock-lot-gaps', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const definition = await prisma.storeAttributeDefinition.create({ data: { storeId: store.id, name: 'Tipo', normalizedName: 'tipo', type: 'TEXT' } })
  const tipo = await prisma.productAttribute.create({
    data: {
      name: 'Tipo',
      type: 'TEXT',
      productId: product.id,
      definitionId: definition.id,
      values: { create: [{ value: 'Entera' }, { value: 'Descremada' }] },
    },
    include: { values: true },
  })
  const enteraV = await prisma.productVariant.create({ data: { sku: 'SLG-ENTERA', price: 100, productId: product.id, storeId: product.storeId } })
  const descremadaV = await prisma.productVariant.create({ data: { sku: 'SLG-DESCREMADA', price: 100, productId: product.id, storeId: product.storeId } })
  await prisma.variantAttributeValue.createMany({
    data: [
      { variantId: enteraV.id, attributeValueId: tipo.values.find((v) => v.value === 'Entera')!.id },
      { variantId: descremadaV.id, attributeValueId: tipo.values.find((v) => v.value === 'Descremada')!.id },
    ],
  })
  const plain = await prisma.product.create({ data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-stock-lot-gaps', storeId: store.id } })
  const plainV = await prisma.productVariant.create({ data: { sku: 'SLG-REMERA', price: 100, productId: plain.id, storeId: plain.storeId } })

  userId = user.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  productId = product.id
  entera = enteraV.id
  descremada = descremadaV.id
  sinVencimiento = { productId: plain.id, variantId: plainV.id }
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
  await prisma.batchConsumption.deleteMany({ where: { batch: { storeId } } })
  await prisma.productBatch.deleteMany({ where: { storeId } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { storeId } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { storeId } } } })
})

describe('a sale with stock without a lot (M9)', () => {
  it('takes it before the expired lot, without asking, and notes it', async () => {
    const good = await addLot(entera, 1, 10)
    const expired = await addLot(entera, 1, -3)
    await setStock(entera, 3)

    const sale = await sellEntera(2)

    expect([await lotQuantity(good.id), await lotQuantity(expired.id), await stockAt(entera)]).toEqual([0, 1, 1])
    expect(await stockWarningsOf(sale.orderId)).toEqual([expect.objectContaining({ code: 'BATCHES_SHORT', quantity: 1 })])
  })

  it('asks before expired units only when good lots and stock without a lot run out', async () => {
    await addLot(entera, 1, 10)
    const expired = await addLot(entera, 1, -3)
    await setStock(entera, 3)

    expect(await rejectionOf(sellEntera(3))).toBe(ORDER_ERROR_MESSAGES.EXPIRED_CONFIRMATION_REQUIRED)

    const sale = await sellEntera(3, { confirmExpiredVariantIds: [entera] })
    expect([await lotQuantity(expired.id), await stockAt(entera)]).toEqual([0, 0])
    const codes = (await stockWarningsOf(sale.orderId)).map((w) => w.code).sort()
    expect(codes).toEqual(['BATCHES_SHORT', 'EXPIRED_UNITS_SOLD'])
  })

  it('never takes the units covering an online reservation', async () => {
    await addLot(entera, 1, 10)
    await setStock(entera, 3)
    await createStorefrontOrderService(null, {
      storeId,
      branchId: centroId,
      items: [{ productId, variantId: entera, quantity: 2 }],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
    })

    expect(await rejectionOf(sellEntera(2))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    await sellEntera(1)
    expect(await stockAt(entera)).toBe(2)
  })
})

describe('showing the gaps', () => {
  it('lists every variant × branch where stock and lots differ, both ways', async () => {
    await addLot(entera, 2, 10)
    await setStock(entera, 5)
    await addLot(descremada, 4, 10, norteId)
    await setStock(descremada, 1, norteId)
    await addLot(descremada, 3, 10)
    await setStock(descremada, 3)

    const gaps = await getStockLotGapsData({ productIds: [productId] })
    expect(gaps.map((g) => [g.variantId, g.branchName, g.stock, g.lots]).sort()).toEqual(
      [[entera, 'Centro', 5, 2], [descremada, 'Norte', 1, 4]].sort(),
    )
  })

  it('Vencimientos and the variant detail carry them, with the variant name', async () => {
    await addLot(entera, 2, 10)
    await setStock(entera, 5)

    const [row] = (await getProductsWithExpiryTrackingData(storeId)).filter((p) => p.id === productId)
    expect(row.stockGaps).toEqual([expect.objectContaining({ variantLabel: 'Entera', branchName: 'Centro', stock: 5, lots: 2 })])

    const detail = await getVariantAdminDetailData(entera, storeId)
    expect(detail?.stockGaps).toEqual([{ branchId: centroId, branchName: 'Centro', stock: 5, lots: 2 }])
  })
})

describe('"Cargar como lote"', () => {
  it('gives the units without a lot an expiry date without adding stock', async () => {
    await addLot(entera, 2, 10)
    await setStock(entera, 5)

    const lot = await declareUntrackedStockService({
      storeId, variantId: entera, branchId: centroId, quantity: 3, expiryDate: daysFromNow(20), batchCode: ' DECL ', createdByUserId: userId,
    })

    expect([lot.quantity, lot.batchCode, await stockAt(entera)]).toEqual([3, 'DECL', 5])
    expect(await getStockLotGapsData({ variantId: entera })).toEqual([])
    expect(await prisma.inventoryMovement.count({ where: { variantId: entera } })).toBe(0)
  })

  it('never declares more units than are without a lot', async () => {
    await addLot(entera, 2, 10)
    await setStock(entera, 5)

    const error = await rejectionOf(
      declareUntrackedStockService({ storeId, variantId: entera, branchId: centroId, quantity: 4, expiryDate: daysFromNow(20), createdByUserId: userId }),
    )
    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.UNTRACKED_QUANTITY_EXCEEDED)

    await setStock(entera, 2)
    const none = await rejectionOf(
      declareUntrackedStockService({ storeId, variantId: entera, branchId: centroId, quantity: 1, expiryDate: daysFromNow(20), createdByUserId: userId }),
    )
    expect(none).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED)
  })
})

describe('"Igualar el stock a los lotes"', () => {
  it('takes stock down to the lots, with a movement', async () => {
    await addLot(entera, 2, 10)
    await setStock(entera, 5)

    await reconcileStockToLotsService({ storeId, variantId: entera, branchId: centroId, expectedStock: 5, expectedLots: 2, createdByUserId: userId })

    expect(await stockAt(entera)).toBe(2)
    const [movement] = await prisma.inventoryMovement.findMany({ where: { variantId: entera } })
    expect([movement.quantityDelta, (movement.metadata as { reason: string }).reason, movement.createdByUserId]).toEqual([
      -3, BATCH_STOCK_MOVEMENT_REASONS.STOCK_LOTS_RECONCILED, userId,
    ])
  })

  it('brings stock up to the lots, also at a branch without a stock row', async () => {
    await addLot(descremada, 4, 10, norteId)

    await reconcileStockToLotsService({ storeId, variantId: descremada, branchId: norteId, expectedStock: 0, expectedLots: 4, createdByUserId: userId })

    expect(await stockAt(descremada, norteId)).toBe(4)
  })

  it('rejects numbers that changed since the screen loaded', async () => {
    await addLot(entera, 2, 10)
    await setStock(entera, 5)

    const error = await rejectionOf(
      reconcileStockToLotsService({ storeId, variantId: entera, branchId: centroId, expectedStock: 6, expectedLots: 2, createdByUserId: userId }),
    )
    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED)
    expect(await stockAt(entera)).toBe(5)
  })

  it('never leaves stock below what online orders are holding', async () => {
    await addLot(entera, 1, 10)
    await setStock(entera, 3)
    await createStorefrontOrderService(null, {
      storeId,
      branchId: centroId,
      items: [{ productId, variantId: entera, quantity: 2 }],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
    })

    const error = await rejectionOf(
      reconcileStockToLotsService({ storeId, variantId: entera, branchId: centroId, expectedStock: 3, expectedLots: 1, createdByUserId: userId }),
    )
    expect(error).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.RECONCILE_BELOW_RESERVED)
    expect(await stockAt(entera)).toBe(3)
  })

  it('only works on products that track expiry, of this store', async () => {
    await setStock(sinVencimiento.variantId, 3)
    const notTracking = await rejectionOf(
      reconcileStockToLotsService({ storeId, variantId: sinVencimiento.variantId, branchId: centroId, expectedStock: 3, expectedLots: 0, createdByUserId: userId }),
    )
    expect(notTracking).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_NOT_TRACKING_EXPIRY)

    const otherStore = await rejectionOf(
      reconcileStockToLotsService({ storeId: 'otra-tienda', variantId: entera, branchId: centroId, expectedStock: 0, expectedLots: 0, createdByUserId: userId }),
    )
    expect(otherStore).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND)
  })
})
