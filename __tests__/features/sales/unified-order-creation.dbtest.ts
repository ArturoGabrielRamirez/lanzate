/**
 * Unified Order Creation — Integration Tests (point 12)
 *
 * The POS and the storefront create sales through one transaction
 * (createOrderTransaction). Runs the real services against the dev DB:
 * - the productId sent by the client is ignored: campaigns and the saved line
 *   follow the variant's real product (both channels, and the price resolver);
 * - only ACTIVE products and non-deleted variants are sold (offline replays are
 *   accepted with a warning — the goods already left);
 * - lines without a variant (precio libre) are rejected by the schema;
 * - storefront: branch must support the delivery type, the online store must be
 *   enabled, a double submit returns the same order, stock errors speak i18n;
 * - the same cart produces the same totals and lines in both channels.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { resolveEffectivePricesBatch } from '@/features/sale-events/services/resolve-effective-prices-batch.service'
import { ORDER_ERROR_MESSAGES, ORDER_VALIDATION_MESSAGES } from '@/features/sales/constants/messages'
import { posOrderSchema } from '@/features/sales/schemas/order-creation.schema'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import type { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'unified-orders-test@example.com'

let userId: string
let storeId: string
let branchId: string
let remeraId: string
let remeraVariant: string
let tazaId: string
let tazaVariant: string
let archivedVariant: string
let archivedId: string
let deletedVariant: string

async function cleanup(email: string) {
  const where = { order: { store: { owner: { email } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.saleEvent.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

function posSale(items: PosOrderInput['items'], overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  return { storeId, branchId, items, payments: [{ method: 'CASH', amount: total }], ...overrides }
}

function onlineOrder(items: CreateStorefrontOrderInput['items'], overrides: Partial<CreateStorefrontOrderInput> = {}): CreateStorefrontOrderInput {
  return {
    storeId,
    branchId,
    items,
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    // A new buyer each time: block 3 allows 3 unpaid online orders per email
    customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
    ...overrides,
  }
}

async function expectError(promise: Promise<unknown>, message: string) {
  try {
    await promise
  } catch (error) {
    expect((error as Error).message).toBe(message)
    return error as Error
  }
  throw new Error(`Expected ${message}`)
}

beforeAll(async () => {
  await cleanup(OWNER_EMAIL)
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'unified-orders', supabaseId: 'unified-orders' } })
  const store = await prisma.store.create({ data: { name: 'Unificada', subdomain: 'unified-orders-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true, supportsPickup: true, supportsDelivery: false } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })

  const remera = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-unified', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const taza = await prisma.product.create({ data: { name: 'Taza', slug: 'taza-unified', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const archived = await prisma.product.create({ data: { name: 'Vieja', slug: 'vieja-unified', storeId: store.id, status: 'ARCHIVED', trackInventory: false } })
  remeraVariant = (await prisma.productVariant.create({ data: { sku: 'UNI-REMERA', price: 1000, productId: remera.id, storeId: remera.storeId } })).id
  tazaVariant = (await prisma.productVariant.create({ data: { sku: 'UNI-TAZA', price: 800, productId: taza.id, storeId: taza.storeId } })).id
  archivedVariant = (await prisma.productVariant.create({ data: { sku: 'UNI-VIEJA', price: 500, productId: archived.id, storeId: archived.storeId } })).id
  deletedVariant = (await prisma.productVariant.create({ data: { sku: 'UNI-BORRADA', price: 1000, productId: remera.id, storeId: remera.storeId, deletedAt: new Date() } })).id

  // Taza at 50% for the whole test run
  await prisma.saleEvent.create({
    data: {
      storeId: store.id,
      name: 'Taza 50%',
      discountType: 'PERCENTAGE',
      value: 50,
      scope: 'SPECIFIC_PRODUCTS',
      startAt: new Date(Date.now() - 86_400_000),
      endAt: new Date(Date.now() + 86_400_000),
      saleEventProducts: { create: [{ productId: taza.id }] },
    },
  })

  userId = user.id
  storeId = store.id
  branchId = branch.id
  remeraId = remera.id
  tazaId = taza.id
  archivedId = archived.id
})

afterAll(async () => {
  await cleanup(OWNER_EMAIL)
})

beforeEach(async () => {
  await prisma.store.update({ where: { id: storeId }, data: { storefrontEnabled: true, taxRate: 0 } })
})

describe('the client productId is never trusted', () => {
  it('POS: a variant sent with a campaign product id is charged at list price and saved as its real product', async () => {
    const result = await createPosOrderService(userId, posSale([{ variantId: remeraVariant, productId: tazaId, quantity: 1, price: 1000 }]))

    expect(result.total).toBe(1000)
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(item.productId).toBe(remeraId)
    expect(item.productNameSnapshot).toBe('Remera')
  })

  it('storefront: same — list price, real product', async () => {
    const result = await createStorefrontOrderService(null, onlineOrder([{ variantId: remeraVariant, productId: tazaId, quantity: 1 }]))

    expect(result.total).toBe(1000)
    const item = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(item.productId).toBe(remeraId)
  })

  it('the price resolver (grid, detail, cart) follows the variant\'s product too', async () => {
    const prices = await resolveEffectivePricesBatch([{ variantId: remeraVariant, productId: tazaId }], storeId)
    expect(prices.get(remeraVariant)).toMatchObject({ effectivePrice: 1000, saleEventId: null })
  })
})

describe('only active products and live variants are sold', () => {
  it('POS rejects an archived product', async () => {
    const error = await expectError(
      createPosOrderService(userId, posSale([{ variantId: archivedVariant, productId: archivedId, quantity: 1, price: 500 }])),
      ORDER_ERROR_MESSAGES.PRODUCT_UNAVAILABLE,
    )
    expect((error as PosOrderError).messageValues).toMatchObject({ product: 'Vieja' })
  })

  it('storefront rejects a deleted variant', async () => {
    await expectError(
      createStorefrontOrderService(null, onlineOrder([{ variantId: deletedVariant, productId: remeraId, quantity: 1 }])),
      ORDER_ERROR_MESSAGES.PRODUCT_UNAVAILABLE,
    )
  })

  it('an offline POS sale of an archived product is accepted with a warning (the goods already left)', async () => {
    const result = await createPosOrderService(
      userId,
      posSale([{ variantId: archivedVariant, productId: archivedId, quantity: 1, price: 500 }], { offlineQueuedAt: new Date().toISOString() }),
    )
    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getOfflineSaleInfo(events)?.warnings).toContainEqual({ code: 'PRODUCT_UNAVAILABLE', productName: 'Vieja' })
  })

  it('lines without a variant (precio libre) are rejected', async () => {
    const input = posSale([{ variantId: null as unknown as string, productId: remeraId, quantity: 1, price: 1, customUnitPrice: 1 } as PosOrderInput['items'][number]])
    await expect(posOrderSchema.validate(input)).rejects.toThrow()
  })
})

describe('storefront rules the POS already had', () => {
  it('rejects delivery to a branch that only does pickup', async () => {
    await expectError(
      createStorefrontOrderService(null, onlineOrder([{ variantId: remeraVariant, productId: remeraId, quantity: 1 }], {
        fulfillment: { type: 'DELIVERY', address: { street: 'Calle 1', city: 'CABA' } },
      })),
      ORDER_VALIDATION_MESSAGES.FULFILLMENT_TYPE_INVALID,
    )
  })

  it('rejects new orders while the online store is turned off', async () => {
    await prisma.store.update({ where: { id: storeId }, data: { storefrontEnabled: false } })
    await expectError(
      createStorefrontOrderService(null, onlineOrder([{ variantId: remeraVariant, productId: remeraId, quantity: 1 }])),
      GUEST_ORDER_ERROR_MESSAGES.STOREFRONT_CLOSED,
    )
  })

  it('a double submit with the same clientReferenceId returns the same order', async () => {
    const input = onlineOrder([{ variantId: remeraVariant, productId: remeraId, quantity: 1 }], { clientReferenceId: crypto.randomUUID() })
    const [first, second] = await Promise.all([createStorefrontOrderService(null, input), createStorefrontOrderService(null, input)])
    expect(second.orderId).toBe(first.orderId)
  })

  it('a reservation without stock fails with the i18n message, product included', async () => {
    const tracked = await prisma.product.create({ data: { name: 'Gorra', slug: 'gorra-unified', storeId, status: 'ACTIVE' } })
    const variant = await prisma.productVariant.create({ data: { sku: 'UNI-GORRA', price: 300, productId: tracked.id, storeId: tracked.storeId } })
    await prisma.variantInventory.create({ data: { variantId: variant.id, branchId, quantity: 1 } })

    const error = await expectError(
      createStorefrontOrderService(null, onlineOrder([{ variantId: variant.id, productId: tracked.id, quantity: 2 }])),
      ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK,
    )
    expect((error as PosOrderError).messageValues).toMatchObject({ product: 'Gorra', available: 1 })
  })

  it('keeps the storefront fulfillment state (pickup in preparation)', async () => {
    const result = await createStorefrontOrderService(null, onlineOrder([{ variantId: remeraVariant, productId: remeraId, quantity: 1 }]))
    const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(fulfillment).toMatchObject({ type: 'PICKUP', status: 'PENDING', pickupStatus: 'IN_PREPARATION' })
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order).toMatchObject({ channel: 'STOREFRONT', lifecycleStatus: 'OPEN', paymentStatus: 'UNPAID', createdByUserId: null })
  })
})

describe('same cart, same numbers in both channels', () => {
  it('totals, lines and campaigns match', async () => {
    const pos = await createPosOrderService(userId, posSale([
      { variantId: tazaVariant, productId: tazaId, quantity: 2, price: 400 },
      { variantId: remeraVariant, productId: remeraId, quantity: 1, price: 1000 },
    ]))
    const online = await createStorefrontOrderService(null, onlineOrder([
      { variantId: tazaVariant, productId: tazaId, quantity: 2 },
      { variantId: remeraVariant, productId: remeraId, quantity: 1 },
    ]))

    const [posOrder, onlineOrderRow] = await Promise.all([
      prisma.order.findUniqueOrThrow({ where: { id: pos.orderId }, include: { items: { orderBy: { productNameSnapshot: 'asc' } } } }),
      prisma.order.findUniqueOrThrow({ where: { id: online.orderId }, include: { items: { orderBy: { productNameSnapshot: 'asc' } } } }),
    ])
    const money = (o: typeof posOrder) => [o.subtotal, o.discountTotal, o.taxTotal, o.shippingTotal, o.total].map((d) => d.toNumber())
    const lines = (o: typeof posOrder) => o.items.map((i) => [i.productNameSnapshot, i.unitPrice.toNumber(), i.price.toNumber(), i.quantity])

    expect(money(posOrder)).toEqual([2600, 800, 0, 0, 1800])
    expect(money(onlineOrderRow)).toEqual(money(posOrder))
    expect(lines(onlineOrderRow)).toEqual(lines(posOrder))
  })
})
