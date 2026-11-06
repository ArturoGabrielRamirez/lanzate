/**
 * Storefront Order Pricing — Integration Tests (point 6)
 *
 * Runs createStorefrontOrderService against the dev DB to verify the storefront
 * prices orders exactly like the POS:
 * - store tax applied and persisted (taxTotal), totals add up;
 * - gross subtotal + discountTotal for campaigns (no double discount on receipts);
 * - minimum order enforced;
 * - a price change since the buyer saw the summary blocks the order.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'storefront-pricing-test@example.com'

let storeId: string
let branchId: string
let productId: string
let variantId: string

async function cleanup() {
  const email = OWNER_EMAIL
  const where = { order: { store: { owner: { email } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.saleEvent.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

function order(overrides: Partial<CreateStorefrontOrderInput> = {}): CreateStorefrontOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 1 }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: 'comprador@example.com',
    ...overrides,
  }
}

async function expectRejected(input: CreateStorefrontOrderInput, message: string) {
  const before = await prisma.order.count({ where: { storeId } })
  try {
    await createStorefrontOrderService(null, input)
  } catch (error) {
    expect(error).toBeInstanceOf(PosOrderError)
    expect((error as Error).message).toBe(message)
    expect(await prisma.order.count({ where: { storeId } })).toBe(before)
    return
  }
  throw new Error(`Expected rejection ${message}`)
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'sf-pricing', supabaseId: 'sf-pricing' } })
  const store = await prisma.store.create({ data: { name: 'SF Pricing', subdomain: 'sf-pricing', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  const product = await prisma.product.create({
    data: { name: 'Remera online', slug: 'remera-online', storeId: store.id, trackInventory: false, status: 'ACTIVE' },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'SF-PRC-1', price: 1500, productId: product.id } })
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.saleEvent.deleteMany({ where: { storeId } })
  await prisma.store.update({ where: { id: storeId }, data: { taxRate: 0 } })
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId },
    update: { minimumOrderAmount: null },
  })
})

describe('Storefront order pricing', () => {
  it('applies the store tax and persists totals that add up', async () => {
    await prisma.store.update({ where: { id: storeId }, data: { taxRate: 21 } })

    const result = await createStorefrontOrderService(null, order())
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })

    expect(saved.taxTotal.toNumber()).toBe(315)
    expect(saved.total.toNumber()).toBe(1815)
    expect(saved.subtotal.sub(saved.discountTotal).add(saved.taxTotal).add(saved.shippingTotal).toNumber()).toBe(saved.total.toNumber())
  })

  it('stores the gross subtotal and the campaign discount', async () => {
    const campaign = await prisma.saleEvent.create({
      data: { storeId, name: 'Promo 10%', discountType: 'PERCENTAGE', value: new Prisma.Decimal(10), scope: 'ALL_STORE', startAt: new Date(Date.now() - 3600_000) },
    })

    const result = await createStorefrontOrderService(null, order())
    const saved = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })

    expect(saved.subtotal.toNumber()).toBe(1500)
    expect(saved.discountTotal.toNumber()).toBe(150)
    expect(saved.total.toNumber()).toBe(1350)

    // The campaign name is saved per order line at sale time (receipt + tracking show it)
    const items = await prisma.orderItem.findMany({ where: { orderId: result.orderId } })
    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' } })
    const lineCampaigns = (created.metadata as { lineCampaigns: Record<string, Array<{ saleEventId: string; name: string }>> }).lineCampaigns
    expect(lineCampaigns[items[0].id]).toEqual([{ saleEventId: campaign.id, name: 'Promo 10%' }])
  })

  it('rejects an order below the minimum without creating it', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { minimumOrderAmount: 5000 } })
    await expectRejected(order(), ORDER_ERROR_MESSAGES.BELOW_MINIMUM)
  })

  it('blocks with PROMO_ENDED when the campaign the buyer saw is gone', async () => {
    await expectRejected(
      order({
        items: [{ variantId, productId, quantity: 1, expectedUnitPrice: 1200, expectedSaleEventId: 'ended-campaign' }],
        expectedTotal: 1200,
      }),
      ORDER_ERROR_MESSAGES.PROMO_ENDED,
    )
  })

  it('blocks with PRICES_CHANGED when the expected total differs', async () => {
    await expectRejected(order({ expectedTotal: 999 }), ORDER_ERROR_MESSAGES.PRICES_CHANGED)
  })
})
