/**
 * Round trips of a big sale — Integration Tests (sales-full-audit-2026-10-28.md, A3)
 *
 * A sale ran ~8 queries per cart line, one after another, inside a 5 s
 * transaction: measured from a dev machine (~60 ms per query), a 10-line sale
 * already timed out. Stock is now locked, read, updated and logged for all
 * lines at once. These tests count the queries the sale's transaction sends,
 * so they guard the fix without depending on network speed.
 *
 * Against the real dev DB.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'
import pg from 'pg'

setDefaultTimeout(120000)

// Count every query the pg driver sends, and how many fall inside a transaction
let counting = false
let insideTx = false
let txQueries = 0
const originalQuery = pg.Client.prototype.query
// eslint-disable-next-line @typescript-eslint/no-explicit-any
;(pg.Client.prototype as any).query = function (...args: any[]) {
  const text: string = typeof args[0] === 'string' ? args[0] : args[0]?.text ?? ''
  if (counting) {
    if (/^\s*BEGIN/i.test(text)) insideTx = true
    if (insideTx) txQueries += 1
    if (/^\s*(COMMIT|ROLLBACK)/i.test(text)) insideTx = false
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (originalQuery as any).apply(this, args)
}

import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'sale-round-trips-test@example.com'
const LINES = 40
// The fixed part of a sale's transaction is ~40 queries; per-line cost must stay near zero
const MAX_TX_QUERIES = 60

let userId: string
let storeId: string
let branchId: string
let variants: { productId: string; variantId: string }[] = []

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function countTxQueries<T>(fn: () => Promise<T>): Promise<{ result: T; queries: number }> {
  txQueries = 0
  insideTx = false
  counting = true
  try {
    const result = await fn()
    return { result, queries: txQueries }
  } finally {
    counting = false
  }
}

async function stocks() {
  const rows = await prisma.variantInventory.findMany({ where: { branchId, variantId: { in: variants.map((v) => v.variantId) } } })
  return rows.map((row) => row.quantity)
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'sale-round-trips', supabaseId: 'sale-round-trips' } })
  const store = await prisma.store.create({ data: { name: 'Round Trips', subdomain: 'sale-round-trips-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  userId = user.id
  storeId = store.id
  branchId = branch.id

  await prisma.product.createMany({
    data: Array.from({ length: LINES }, (_, i) => ({ status: 'ACTIVE' as const, name: `Producto ${i}`, slug: `round-trips-${i}`, storeId })),
  })
  const products = await prisma.product.findMany({ where: { storeId } })
  await prisma.productVariant.createMany({ data: products.map((p, i) => ({ sku: `RT-${i}`, price: 10, productId: p.id, storeId: p.storeId })) })
  const created = await prisma.productVariant.findMany({ where: { product: { storeId } } })
  await prisma.variantInventory.createMany({ data: created.map((v) => ({ variantId: v.id, branchId, quantity: 5 })) })
  variants = created.map((v) => ({ productId: v.productId, variantId: v.id }))
})

afterAll(async () => {
  await cleanup()
})

describe(`a ${LINES}-line POS sale`, () => {
  let orderId = ''

  it(`sells within ${MAX_TX_QUERIES} queries and deducts every line`, async () => {
    const items = variants.map((v) => ({ ...v, quantity: 2, price: 10 }))
    const { result, queries } = await countTxQueries(() =>
      createPosOrderService(userId, { storeId, branchId, items, payments: [{ method: 'CASH', amount: 20 * LINES }] }),
    )
    orderId = result.orderId

    expect(queries).toBeLessThanOrEqual(MAX_TX_QUERIES)
    expect((await stocks()).every((quantity) => quantity === 3)).toBe(true)
    expect(await prisma.inventoryMovement.count({ where: { orderId, type: 'SALE_DEDUCT' } })).toBe(LINES)
  })

  it(`returns every line within ${MAX_TX_QUERIES} queries and puts all units back`, async () => {
    const orderItems = await prisma.orderItem.findMany({ where: { orderId } })
    const { queries } = await countTxQueries(() =>
      createOrderRefundService({
        orderId,
        amount: new Prisma.Decimal(20 * LINES),
        actorUserId: userId,
        items: orderItems.map((item) => ({ orderItemId: item.id, quantity: item.quantity })),
        returnToStock: true,
      }),
    )

    expect(queries).toBeLessThanOrEqual(MAX_TX_QUERIES)
    expect((await stocks()).every((quantity) => quantity === 5)).toBe(true)
    expect(await prisma.inventoryMovement.count({ where: { orderId, type: 'RETURN_RESTOCK' } })).toBe(LINES)
  })

  it('still refuses a line without enough stock, naming it', async () => {
    const items = variants.map((v, i) => ({ ...v, quantity: i === 7 ? 6 : 1, price: 10 }))
    let error: Error | null = null
    try {
      await createPosOrderService(userId, { storeId, branchId, items, payments: [{ method: 'CASH', amount: 10 * (LINES + 5) }] })
    } catch (e) {
      error = e as Error
    }
    expect(error?.message).toBe('errors.order.insufficientStock')
    // Nothing was deducted: the whole sale rolled back
    expect((await stocks()).every((quantity) => quantity === 5)).toBe(true)
  })
})
