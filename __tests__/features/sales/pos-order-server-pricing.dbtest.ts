/**
 * POS Order Server Pricing — Integration Tests (point 4)
 *
 * Runs createPosOrderService against the dev DB (like create-pos-order.data.test.ts)
 * to verify the POS server prices and validates every sale on its own:
 * - client money fields (eventPrice, taxRate, shippingTotal) are ignored;
 * - campaigns and store tax are applied server-side and persisted so totals add up;
 * - a promo that ended since the cart was built blocks the sale (PROMO_ENDED);
 * - payments must cover the total; cash change is stored apart (paidTotal === total);
 * - minimum order, enabled payment methods, store ownership;
 * - a QUOTE (presupuesto) order left from before quotes were removed can't be paid (M5);
 * - offline replays evaluate campaigns at the sale moment and never block.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentData } from '@/features/sales/data/add-order-payment.data'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { previewPosCartService } from '@/features/sales/services/preview-pos-cart.service'
import type { PosOrderInput } from '@/features/sales/types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

// Each test hits a remote Supabase DB with many queries.
setDefaultTimeout(60000)

const OWNER_EMAIL = 'pos-pricing-test@example.com'
const OTHER_OWNER_EMAIL = 'pos-pricing-other@example.com'

let userId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string
let foreignVariantId: string
let foreignProductId: string

async function cleanup(email: string) {
  const where = { order: { user: { email } } }
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { user: { email } } })
  await prisma.saleEvent.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

async function createStoreWithVariant(email: string, suffix: string, price: number) {
  const user = await prisma.user.create({ data: { email, username: `pricing-${suffix}`, supabaseId: `pricing-${suffix}` } })
  const store = await prisma.store.create({ data: { name: `Pricing ${suffix}`, subdomain: `pricing-${suffix}`, ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: branch.id, method: 'CASH' },
      { branchId: branch.id, method: 'CARD' },
    ],
  })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: `Remera ${suffix}`, slug: `remera-${suffix}`, storeId: store.id, trackInventory: false },
  })
  const variant = await prisma.productVariant.create({ data: { sku: `PRC-${suffix}`.toUpperCase(), price, productId: product.id, storeId: product.storeId } })
  return { user, store, branch, product, variant }
}

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 1, price: 1000 }],
    payments: [{ method: 'CASH', amount: 1000 }],
    ...overrides,
  }
}

async function expectRejected(input: PosOrderInput, message: string) {
  const before = await prisma.order.count({ where: { storeId } })
  try {
    await createPosOrderService(userId, input)
  } catch (error) {
    expect(error).toBeInstanceOf(PosOrderError)
    expect((error as Error).message).toBe(message)
    expect(await prisma.order.count({ where: { storeId } })).toBe(before)
    return
  }
  throw new Error(`Expected rejection ${message}`)
}

beforeAll(async () => {
  await cleanup(OWNER_EMAIL)
  await cleanup(OTHER_OWNER_EMAIL)

  const mine = await createStoreWithVariant(OWNER_EMAIL, 'mine', 1000)
  userId = mine.user.id
  storeId = mine.store.id
  branchId = mine.branch.id
  productId = mine.product.id
  variantId = mine.variant.id

  const other = await createStoreWithVariant(OTHER_OWNER_EMAIL, 'other', 5)
  foreignProductId = other.product.id
  foreignVariantId = other.variant.id
})

afterAll(async () => {
  await cleanup(OWNER_EMAIL)
  await cleanup(OTHER_OWNER_EMAIL)
})

beforeEach(async () => {
  await prisma.saleEvent.deleteMany({ where: { storeId } })
  await prisma.store.update({ where: { id: storeId }, data: { taxRate: 0 } })
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId },
    update: { minimumOrderAmount: null, maximumOrderAmount: null, multiplePaymentsEnabled: false, fiadoEnabled: false },
  })
})

describe('POS server pricing', () => {
  it('ignores eventPrice, taxRate and shippingTotal sent by the client', async () => {
    const input = {
      ...sale({ items: [{ variantId, productId, quantity: 1, price: 1000, eventPrice: 0 } as PosOrderInput['items'][number]] }),
      taxRate: -100,
      shippingTotal: -5000,
    } as PosOrderInput

    const result = await createPosOrderService(userId, input)

    expect(result.total).toBe(1000)
    expect(result.paymentStatus).toBe('PAID')
  })

  it('applies the store tax, stays PAID and persists totals that add up', async () => {
    await prisma.store.update({ where: { id: storeId }, data: { taxRate: 21 } })

    const result = await createPosOrderService(userId, sale({ payments: [{ method: 'CASH', amount: 1210 }] }))
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })

    expect(result.paymentStatus).toBe('PAID')
    expect(order.taxTotal.toNumber()).toBe(210)
    expect(order.subtotal.sub(order.discountTotal).add(order.taxTotal).add(order.shippingTotal).toNumber()).toBe(order.total.toNumber())
  })

  it('applies a running campaign: list unitPrice, campaign price and discountTotal', async () => {
    const campaign = await prisma.saleEvent.create({
      data: { storeId, name: 'Finde 20%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(20), scope: 'ALL_STORE', startAt: new Date(Date.now() - 3600_000) },
    })

    const result = await createPosOrderService(userId, sale({ payments: [{ method: 'CASH', amount: 800 }] }))
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { items: true } })

    expect(order.subtotal.toNumber()).toBe(1000)
    expect(order.discountTotal.toNumber()).toBe(200)
    expect(order.total.toNumber()).toBe(800)
    expect(order.items[0].unitPrice.toNumber()).toBe(1000)
    expect(order.items[0].price.toNumber()).toBe(800)

    // The campaign name is saved per order line at sale time (receipt shows it)
    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' } })
    const lineCampaigns = (created.metadata as { lineCampaigns: Record<string, Array<{ saleEventId: string; name: string }>> }).lineCampaigns
    expect(lineCampaigns[order.items[0].id]).toEqual([{ saleEventId: campaign.id, name: 'Finde 20%' }])

    // Renaming the campaign later does not change what was saved
    await prisma.saleEvent.update({ where: { id: campaign.id }, data: { name: 'Otro nombre' } })
    const after = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' } })
    expect((after.metadata as { lineCampaigns: Record<string, Array<{ name: string }>> }).lineCampaigns[order.items[0].id][0].name).toBe('Finde 20%')
  })

  it('blocks with PROMO_ENDED when the campaign the cashier saw is gone', async () => {
    // Legacy single-campaign field — what an offline sale queued before D1 sends
    await expectRejected(
      sale({
        items: [{ variantId, productId, quantity: 1, price: 1000, expectedUnitPrice: 800, expectedSaleEventId: 'ended-campaign' }],
        payments: [{ method: 'CASH', amount: 800 }],
        expectedTotal: 800,
      }),
      ORDER_ERROR_MESSAGES.PROMO_ENDED,
    )
  })

  it('chains two combinable campaigns and saves both names on the line (D1)', async () => {
    const startAt = new Date(Date.now() - 3600_000)
    const store10 = await prisma.saleEvent.create({
      data: { storeId, name: 'Tienda 10%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(10), scope: 'ALL_STORE', combinable: true, startAt, createdAt: new Date(Date.now() - 7200_000) },
    })
    const product20 = await prisma.saleEvent.create({
      data: {
        storeId,
        name: 'Remera 20%',
        discountType: 'PERCENTAGE',
        value: new Prisma.Decimal(20),
        scope: 'SPECIFIC_PRODUCTS',
        combinable: true,
        startAt,
        saleEventProducts: { create: { productId } },
      },
    })

    const preview = await previewPosCartService({ storeId, branchId, items: [{ variantId, productId, quantity: 1 }], fulfillmentType: 'PICKUP' })
    expect(preview.lines[0].effectivePrice).toBe(720)
    expect(preview.lines[0].saleEventIds).toEqual([store10.id, product20.id])
    expect(preview.lines[0].eventName).toBe('Tienda 10% + Remera 20%')

    const result = await createPosOrderService(userId, sale({
      items: [{ variantId, productId, quantity: 1, price: 1000, expectedUnitPrice: 720, expectedSaleEventIds: preview.lines[0].saleEventIds }],
      payments: [{ method: 'CASH', amount: 720 }],
      expectedTotal: 720,
    }))
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { items: true } })

    expect(order.total.toNumber()).toBe(720)
    expect(order.discountTotal.toNumber()).toBe(280)
    expect(order.items[0].price.toNumber()).toBe(720)

    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' } })
    const lineCampaigns = (created.metadata as { lineCampaigns: Record<string, Array<{ saleEventId: string; name: string }>> }).lineCampaigns
    expect(lineCampaigns[order.items[0].id]).toEqual([
      { saleEventId: store10.id, name: 'Tienda 10%' },
      { saleEventId: product20.id, name: 'Remera 20%' },
    ])
  })

  it('blocks with PROMO_ENDED when one of two chained campaigns was paused (D1)', async () => {
    const startAt = new Date(Date.now() - 3600_000)
    const store10 = await prisma.saleEvent.create({
      data: { storeId, name: 'Tienda 10%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(10), scope: 'ALL_STORE', combinable: true, startAt, status: 'PAUSED' },
    })
    const all20 = await prisma.saleEvent.create({
      data: { storeId, name: 'Finde 20%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(20), scope: 'ALL_STORE', combinable: true, startAt },
    })

    await expectRejected(
      sale({
        items: [{ variantId, productId, quantity: 1, price: 1000, expectedUnitPrice: 720, expectedSaleEventIds: [store10.id, all20.id] }],
        payments: [{ method: 'CASH', amount: 720 }],
        expectedTotal: 720,
      }),
      ORDER_ERROR_MESSAGES.PROMO_ENDED,
    )
  })

  it('blocks with PRICES_CHANGED when only the expected total differs', async () => {
    await expectRejected(sale({ expectedTotal: 900 }), ORDER_ERROR_MESSAGES.PRICES_CHANGED)
  })

  it('rejects an insufficient payment without creating the order', async () => {
    await expectRejected(sale({ payments: [{ method: 'CASH', amount: 700 }] }), ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT)
  })

  it('stores cash change apart so paidTotal equals the total', async () => {
    const result = await createPosOrderService(userId, sale({ payments: [{ method: 'CASH', amount: 1500 }] }))
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId }, include: { payments: true } })

    expect(order.paidTotal.toNumber()).toBe(1000)
    expect(order.payments[0].amount.toNumber()).toBe(1000)
    expect(order.payments[0].metadata).toEqual({ tendered: 1500, change: 500 })
  })

  it('rejects a sale below the minimum', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { minimumOrderAmount: 5000 } })

    await expectRejected(sale(), ORDER_ERROR_MESSAGES.BELOW_MINIMUM)
  })

  it('never blocks a sale on the online maximum (storefront only)', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { maximumOrderAmount: 500 } })

    const result = await createPosOrderService(userId, sale())
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order.total.toNumber()).toBe(1000)
  })

  it('refuses a payment on a leftover QUOTE order', async () => {
    const result = await createPosOrderService(userId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    await prisma.order.update({ where: { id: result.orderId }, data: { lifecycleStatus: 'QUOTE' } })

    // try/catch, not expect().rejects — an awaited DB call inside rejects hangs bun's afterAll
    let error: unknown = null
    try {
      await prisma.$transaction((tx) =>
        addOrderPaymentData({ tx, orderId: result.orderId, payments: [{ method: 'CASH', amount: 1000 }], createdByUserId: userId }),
      )
    } catch (e) {
      error = e
    }

    expect((error as Error | null)?.message).toContain('lifecycleStatus=QUOTE')
    expect(await prisma.orderPayment.count({ where: { orderId: result.orderId } })).toBe(0)
  })

  it('rejects a payment method not enabled at the branch', async () => {
    await expectRejected(sale({ payments: [{ method: 'TRANSFER', amount: 1000 }] }), ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED)
  })

  it('rejects a variant of another store', async () => {
    await expect(
      createPosOrderService(userId, sale({ items: [{ variantId: foreignVariantId, productId: foreignProductId, quantity: 1, price: 5 }], payments: [{ method: 'CASH', amount: 5 }] })),
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.NOT_FOUND)
  })
})

describe('POS server pricing — offline replays', () => {
  it('evaluates campaigns at the moment the sale happened', async () => {
    const saleMoment = new Date(Date.now() - 2 * 3600_000)
    const campaign = await prisma.saleEvent.create({
      data: {
        storeId,
        name: 'Hasta hace una hora',
        discountType: 'PERCENTAGE',
        value: new Prisma.Decimal(20),
        scope: 'ALL_STORE',
        startAt: new Date(Date.now() - 5 * 3600_000),
        endAt: new Date(Date.now() - 3600_000),
        createdAt: new Date(Date.now() - 6 * 3600_000),
      },
    })

    // Ended since: it only counts because the till applied it to the line (M7 + M8)
    const result = await createPosOrderService(
      userId,
      sale({
        items: [{ variantId, productId, quantity: 1, price: 1000, expectedUnitPrice: 800, expectedSaleEventIds: [campaign.id] }],
        payments: [{ method: 'CASH', amount: 800 }],
        offlineQueuedAt: saleMoment.toISOString(),
        clientReferenceId: crypto.randomUUID(),
      }),
    )
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })

    expect(result.total).toBe(800)
    expect(result.paymentStatus).toBe('PAID')
    expect(order.placedAt?.toISOString()).toBe(saleMoment.toISOString())
    expect(order.createdAt.toISOString()).toBe(saleMoment.toISOString())
  })

  it('accepts a short payment as partially paid and records a warning', async () => {
    const result = await createPosOrderService(
      userId,
      sale({
        items: [{ variantId, productId, quantity: 1, price: 1000, expectedUnitPrice: 900 }],
        payments: [{ method: 'CASH', amount: 900 }],
        expectedTotal: 900,
        offlineQueuedAt: new Date(Date.now() - 60_000).toISOString(),
      }),
    )

    expect(result.paymentStatus).toBe('PARTIALLY_PAID')

    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' } })
    const offline = (event.metadata as { offline: { warnings: Array<{ code: string }> } }).offline
    expect(offline.warnings.map((w) => w.code)).toEqual(['PRICE_DIFFERENCE', 'PAYMENT_SHORT'])
  })

  it('deducts stock for a short offline sale once, even after the missing payment arrives', async () => {
    const tracked = await prisma.product.create({ data: { status: 'ACTIVE', name: 'Taza', slug: 'taza-pricing', storeId, trackInventory: true } })
    const trackedVariant = await prisma.productVariant.create({ data: { sku: 'PRC-TAZA', price: 1000, productId: tracked.id, storeId: tracked.storeId } })
    await prisma.variantInventory.create({ data: { variantId: trackedVariant.id, branchId, quantity: 10 } })

    const result = await createPosOrderService(
      userId,
      sale({
        items: [{ variantId: trackedVariant.id, productId: tracked.id, quantity: 2, price: 1000 }],
        payments: [{ method: 'CASH', amount: 1500 }],
        offlineQueuedAt: new Date(Date.now() - 60_000).toISOString(),
      }),
    )
    expect(result.paymentStatus).toBe('PARTIALLY_PAID')

    const stockAfterSale = await prisma.variantInventory.findUniqueOrThrow({
      where: { variantId_branchId: { variantId: trackedVariant.id, branchId } },
    })
    expect(stockAfterSale.quantity).toBe(8)

    await prisma.$transaction((tx) =>
      addOrderPaymentData({ tx, orderId: result.orderId, payments: [{ method: 'CASH', amount: 500 }], createdByUserId: userId }),
    )

    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    const stockAfterPayment = await prisma.variantInventory.findUniqueOrThrow({
      where: { variantId_branchId: { variantId: trackedVariant.id, branchId } },
    })
    expect(order.paymentStatus).toBe('PAID')
    expect(stockAfterPayment.quantity).toBe(8)
  })

  it('still rejects a variant of another store', async () => {
    await expect(
      createPosOrderService(
        userId,
        sale({
          items: [{ variantId: foreignVariantId, productId: foreignProductId, quantity: 1, price: 5 }],
          payments: [{ method: 'CASH', amount: 5 }],
          offlineQueuedAt: new Date(Date.now() - 60_000).toISOString(),
        }),
      ),
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.NOT_FOUND)
  })
})

describe('POS cart preview', () => {
  it('returns the same totals the sale will charge (campaign + tax)', async () => {
    await prisma.store.update({ where: { id: storeId }, data: { taxRate: 21 } })
    await prisma.saleEvent.create({
      data: { storeId, name: 'Finde 20%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(20), scope: 'ALL_STORE', startAt: new Date(Date.now() - 3600_000) },
    })

    const preview = await previewPosCartService({
      storeId,
      branchId,
      items: [{ variantId, productId, quantity: 2 }],
      fulfillmentType: 'PICKUP',
    })

    expect(preview.lines[0]).toMatchObject({ variantId, listPrice: 1000, effectivePrice: 800, eventName: 'Finde 20%' })
    expect(preview.totals).toMatchObject({ subtotal: 2000, discountTotal: 400, taxTotal: 336, total: 1936 })

    const result = await createPosOrderService(
      userId,
      sale({
        items: [{
          variantId,
          productId,
          quantity: 2,
          price: 1000,
          expectedUnitPrice: preview.lines[0].effectivePrice,
          expectedSaleEventIds: preview.lines[0].saleEventIds,
        }],
        payments: [{ method: 'CASH', amount: preview.totals.total }],
        expectedTotal: preview.totals.total,
      }),
    )
    expect(result.total).toBe(preview.totals.total)
    expect(result.paymentStatus).toBe('PAID')
  })

  it('does not create any order', async () => {
    const before = await prisma.order.count({ where: { storeId } })
    await previewPosCartService({ storeId, branchId, items: [{ variantId, productId, quantity: 1 }], fulfillmentType: 'PICKUP' })
    expect(await prisma.order.count({ where: { storeId } })).toBe(before)
  })

  it('rejects a variant of another store', async () => {
    await expect(
      previewPosCartService({ storeId, branchId, items: [{ variantId: foreignVariantId, productId: foreignProductId, quantity: 1 }], fulfillmentType: 'PICKUP' }),
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.NOT_FOUND)
  })
})
