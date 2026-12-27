/**
 * Expiry activation: open orders summary — DB tests (stage 2b)
 * (agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md, 4.1 and 6.2)
 *
 * getOpenOrdersSummaryData tells the activation wizard how many OPEN orders have an item of the product
 * (any payment status), lists up to 5 by number (newest first) and sums the units held by live reservations.
 *
 * WRITTEN, NOT RUN: the development database is the production one. Runs only through
 * `bun run test:db` with TEST_DATABASE_URL pointing at a throwaway database (agent-os/test-database.md).
 * Never run this file with `bun test` against the project's own database.
 *
 * Creates real rows with its own owners and stores (unique email and subdomain); every delete is scoped
 * by store, never by a bare `undefined`.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { getOpenOrdersSummaryData } from '@/features/product-expiry/data/get-open-orders-summary.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(120000)

const OWNER_EMAIL = 'expiry-open-orders-dbtest@example.com'
const OTHER_OWNER_EMAIL = 'expiry-open-orders-dbtest-other@example.com'

type LifecycleStatus = 'QUOTE' | 'OPEN' | 'COMPLETED' | 'CANCELLED'
type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED'

let storeId: string
let otherStoreId: string
let branchId: string
let otherBranchId: string
let productId: string
let firstVariantId: string
let secondVariantId: string
let otherProductId: string
let otherProductVariantId: string
let otherStoreProductId: string
let otherStoreVariantId: string
let saleNumber = 1

async function cleanup() {
  for (const email of [OWNER_EMAIL, OTHER_OWNER_EMAIL]) {
    const owner = { owner: { email } }
    await prisma.inventoryReservation.deleteMany({ where: { order: { store: owner } } })
    await prisma.orderItem.deleteMany({ where: { order: { store: owner } } })
    await prisma.orderFulfillment.deleteMany({ where: { order: { store: owner } } })
    await prisma.order.deleteMany({ where: { store: owner } })
    await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
    await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
    await prisma.product.deleteMany({ where: { store: owner } })
    await prisma.branch.deleteMany({ where: { store: owner } })
    await prisma.store.deleteMany({ where: owner })
    await prisma.user.deleteMany({ where: { email } })
  }
}

interface OrderInput {
  store?: string
  branch?: string
  status?: LifecycleStatus
  payment?: PaymentStatus
  /** One entry per item: the variant and its quantity. */
  items: { productId: string; variantId: string; quantity?: number }[]
}

/** Creates an order (with a fulfillment and its items) and returns its id and sale number. */
async function createOrder(input: OrderInput) {
  const store = input.store ?? storeId
  const branch = input.branch ?? (store === otherStoreId ? otherBranchId : branchId)
  const number = saleNumber++
  const order = await prisma.order.create({
    data: {
      storeId: store,
      branchId: branch,
      channel: 'POS',
      saleNumber: number,
      subtotal: 1234.56,
      total: 1234.56,
      customerName: 'Cliente Secreto',
      customerEmail: 'cliente-secreto@example.com',
      lifecycleStatus: input.status ?? 'OPEN',
      paymentStatus: input.payment ?? 'UNPAID',
    },
  })
  const fulfillment = await prisma.orderFulfillment.create({ data: { orderId: order.id, type: 'PICKUP', branchId: branch } })
  const itemIds: string[] = []
  for (const item of input.items) {
    const created = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity ?? 1,
        currency: 'ARS',
        unitPrice: 100,
        price: 100,
        productNameSnapshot: 'Leche',
        lineSubtotal: 100,
        lineTotal: 100,
        fulfillmentId: fulfillment.id,
      },
    })
    itemIds.push(created.id)
  }
  return { id: order.id, saleNumber: number, itemIds }
}

async function reserve(input: {
  orderId: string
  variantId: string
  quantity: number
  status?: 'ACTIVE' | 'RELEASED' | 'CONSUMED'
  expiresAt?: Date | null
  branch?: string
}) {
  await prisma.inventoryReservation.create({
    data: {
      orderId: input.orderId,
      branchId: input.branch ?? branchId,
      variantId: input.variantId,
      quantity: input.quantity,
      status: input.status ?? 'ACTIVE',
      expiresAt: input.expiresAt ?? null,
    },
  })
}

const ofProduct = (variantId: string, quantity = 1) => ({ productId, variantId, quantity })

const HOUR = 60 * 60 * 1000

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'expiry-open-orders-dbtest', supabaseId: 'expiry-open-orders-dbtest' },
  })
  const otherUser = await prisma.user.create({
    data: { email: OTHER_OWNER_EMAIL, username: 'expiry-open-orders-dbtest-other', supabaseId: 'expiry-open-orders-dbtest-other' },
  })
  const store = await prisma.store.create({ data: { name: 'Pedidos abiertos', subdomain: 'expiry-open-orders-dbtest', ownerId: user.id } })
  const otherStore = await prisma.store.create({
    data: { name: 'Otra tienda', subdomain: 'expiry-open-orders-dbtest-other', ownerId: otherUser.id },
  })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const otherBranch = await prisma.branch.create({ data: { name: 'Otra sucursal', storeId: otherStore.id, isMain: true } })

  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Leche', slug: 'leche-expiry-open-orders-dbtest', storeId: store.id, trackInventory: true },
  })
  const first = await prisma.productVariant.create({
    data: { sku: 'EOO-ENTERA', price: 100, productId: product.id, storeId: store.id, trackInventory: true },
  })
  const second = await prisma.productVariant.create({
    data: { sku: 'EOO-DESCREMADA', price: 100, productId: product.id, storeId: store.id, trackInventory: true },
  })
  const otherProduct = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yerba', slug: 'yerba-expiry-open-orders-dbtest', storeId: store.id, trackInventory: true },
  })
  const otherProductVariant = await prisma.productVariant.create({
    data: { sku: 'EOO-YERBA', price: 100, productId: otherProduct.id, storeId: store.id, trackInventory: true },
  })
  const otherStoreProduct = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Leche ajena', slug: 'leche-ajena-expiry-open-orders-dbtest', storeId: otherStore.id, trackInventory: true },
  })
  const otherStoreVariant = await prisma.productVariant.create({
    data: { sku: 'EOO-AJENA', price: 100, productId: otherStoreProduct.id, storeId: otherStore.id, trackInventory: true },
  })

  storeId = store.id
  otherStoreId = otherStore.id
  branchId = branch.id
  otherBranchId = otherBranch.id
  productId = product.id
  firstVariantId = first.id
  secondVariantId = second.id
  otherProductId = otherProduct.id
  otherProductVariantId = otherProductVariant.id
  otherStoreProductId = otherStoreProduct.id
  otherStoreVariantId = otherStoreVariant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.inventoryReservation.deleteMany({ where: { order: { storeId } } })
  await prisma.inventoryReservation.deleteMany({ where: { order: { storeId: otherStoreId } } })
  for (const scope of [storeId, otherStoreId]) {
    await prisma.orderItem.deleteMany({ where: { order: { storeId: scope } } })
    await prisma.orderFulfillment.deleteMany({ where: { order: { storeId: scope } } })
    await prisma.order.deleteMany({ where: { storeId: scope } })
  }
})

describe('getOpenOrdersSummaryData (real database)', () => {
  it('returns zeros and an empty list when the product has no orders', async () => {
    expect(await getOpenOrdersSummaryData(storeId, productId)).toEqual({ count: 0, reservedUnits: 0, orders: [] })
  })

  it('counts only OPEN orders: QUOTE, CANCELLED and COMPLETED do not count', async () => {
    const open = await createOrder({ status: 'OPEN', items: [ofProduct(firstVariantId)] })
    await createOrder({ status: 'QUOTE', items: [ofProduct(firstVariantId)] })
    await createOrder({ status: 'CANCELLED', items: [ofProduct(firstVariantId)] })
    await createOrder({ status: 'COMPLETED', items: [ofProduct(firstVariantId)] })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(1)
    expect(summary.orders.map((order) => order.saleNumber)).toEqual([open.saleNumber])
  })

  it('counts an open order whatever its payment status', async () => {
    const statuses: PaymentStatus[] = ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']
    const created = []
    for (const payment of statuses) created.push(await createOrder({ payment, items: [ofProduct(firstVariantId)] }))

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(5)
    expect(summary.orders.map((order) => order.paymentStatus)).toEqual([...statuses].reverse())
  })

  it('counts an order once when it has several items of the product (same or different variants)', async () => {
    await createOrder({ items: [ofProduct(firstVariantId, 2), ofProduct(firstVariantId, 3), ofProduct(secondVariantId, 1)] })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(1)
    expect(summary.orders).toHaveLength(1)
  })

  it('counts an order that mixes the product with others, and ignores an order of only other products', async () => {
    const mixed = await createOrder({
      items: [ofProduct(firstVariantId), { productId: otherProductId, variantId: otherProductVariantId }],
    })
    await createOrder({ items: [{ productId: otherProductId, variantId: otherProductVariantId }] })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(1)
    expect(summary.orders.map((order) => order.saleNumber)).toEqual([mixed.saleNumber])
  })

  it('does not mix in orders of another store, even with the same shape', async () => {
    await createOrder({ items: [ofProduct(firstVariantId)] })
    await createOrder({ store: otherStoreId, items: [{ productId: otherStoreProductId, variantId: otherStoreVariantId }] })

    expect((await getOpenOrdersSummaryData(storeId, productId)).count).toBe(1)
    // Asking for a product of the other store through this store's id finds nothing
    expect(await getOpenOrdersSummaryData(storeId, otherStoreProductId)).toEqual({ count: 0, reservedUnits: 0, orders: [] })
  })

  it('lists at most 5 orders, newest first, with the real total (7 orders: count 7, 5 listed)', async () => {
    const created = []
    for (let index = 0; index < 7; index++) created.push(await createOrder({ items: [ofProduct(firstVariantId)] }))

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(7)
    expect(summary.orders).toHaveLength(5)
    expect(summary.orders.map((order) => order.saleNumber)).toEqual(
      created
        .slice(-5)
        .map((order) => order.saleNumber)
        .reverse(),
    )
  })

  it('lists every order when there are fewer than 5', async () => {
    const first = await createOrder({ items: [ofProduct(firstVariantId)] })
    const second = await createOrder({ payment: 'PAID', items: [ofProduct(secondVariantId)] })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(2)
    expect(summary.orders).toEqual([
      { saleNumber: second.saleNumber, paymentStatus: 'PAID' },
      { saleNumber: first.saleNumber, paymentStatus: 'UNPAID' },
    ])
  })

  it('sums only live reservations: ACTIVE and not expired (no deadline or in the future)', async () => {
    const order = await createOrder({ items: [ofProduct(firstVariantId, 10)] })
    const secondOrder = await createOrder({ items: [ofProduct(secondVariantId, 10)] })
    await reserve({ orderId: order.id, variantId: firstVariantId, quantity: 4, expiresAt: null })
    await reserve({ orderId: secondOrder.id, variantId: secondVariantId, quantity: 3, expiresAt: new Date(Date.now() + HOUR) })

    expect((await getOpenOrdersSummaryData(storeId, productId)).reservedUnits).toBe(7)
  })

  it('ignores expired, RELEASED and CONSUMED reservations', async () => {
    const live = await createOrder({ items: [ofProduct(firstVariantId, 10)] })
    const expired = await createOrder({ items: [ofProduct(firstVariantId, 10)] })
    const released = await createOrder({ items: [ofProduct(firstVariantId, 10)] })
    const consumed = await createOrder({ items: [ofProduct(firstVariantId, 10)] })
    await reserve({ orderId: live.id, variantId: firstVariantId, quantity: 2 })
    await reserve({ orderId: expired.id, variantId: firstVariantId, quantity: 20, expiresAt: new Date(Date.now() - HOUR) })
    await reserve({ orderId: released.id, variantId: firstVariantId, quantity: 30, status: 'RELEASED' })
    await reserve({ orderId: consumed.id, variantId: firstVariantId, quantity: 40, status: 'CONSUMED' })

    expect((await getOpenOrdersSummaryData(storeId, productId)).reservedUnits).toBe(2)
  })

  it('does not count reservations of other products or of another store', async () => {
    const mine = await createOrder({ items: [ofProduct(firstVariantId, 5)] })
    const another = await createOrder({ items: [{ productId: otherProductId, variantId: otherProductVariantId, quantity: 5 }] })
    const foreign = await createOrder({
      store: otherStoreId,
      items: [{ productId: otherStoreProductId, variantId: otherStoreVariantId, quantity: 5 }],
    })
    await reserve({ orderId: mine.id, variantId: firstVariantId, quantity: 5 })
    await reserve({ orderId: another.id, variantId: otherProductVariantId, quantity: 50 })
    await reserve({ orderId: foreign.id, variantId: otherStoreVariantId, quantity: 500, branch: otherBranchId })

    expect((await getOpenOrdersSummaryData(storeId, productId)).reservedUnits).toBe(5)
  })

  it('returns reservedUnits 0 with orders but no reservations', async () => {
    await createOrder({ items: [ofProduct(firstVariantId)] })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(summary.count).toBe(1)
    expect(summary.reservedUnits).toBe(0)
  })

  it('returns plain numbers (not bigint) so the server action can serialize it', async () => {
    const order = await createOrder({ items: [ofProduct(firstVariantId)] })
    await reserve({ orderId: order.id, variantId: firstVariantId, quantity: 3 })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(typeof summary.count).toBe('number')
    expect(typeof summary.reservedUnits).toBe('number')
    expect(typeof summary.orders[0].saleNumber).toBe('number')
    expect(() => JSON.stringify(summary)).not.toThrow()
  })

  it('exposes no client data and no amounts: only count, reservedUnits and orders with saleNumber and paymentStatus', async () => {
    const order = await createOrder({ items: [ofProduct(firstVariantId)] })
    await reserve({ orderId: order.id, variantId: firstVariantId, quantity: 1 })

    const summary = await getOpenOrdersSummaryData(storeId, productId)

    expect(Object.keys(summary).sort()).toEqual(['count', 'orders', 'reservedUnits'])
    expect(Object.keys(summary.orders[0]).sort()).toEqual(['paymentStatus', 'saleNumber'])
    const text = JSON.stringify(summary)
    expect(text).not.toContain('Cliente Secreto')
    expect(text).not.toContain('cliente-secreto')
    expect(text).not.toContain('1234')
  })
})
