/**
 * Digital Order Fulfillments — Database Tests (sales-digital-delivery-plan.md, fase 2)
 *
 * Runs the single sale transaction against Postgres (`bun run test:db`) to pin
 * how the server builds fulfillments from each product's isDigital:
 * - an all-digital POS sale gets one DIGITAL fulfillment (digitalStatus PENDING)
 *   and no shipping, whatever pickup/delivery the screen sent;
 * - a mixed sale gets the counter pickup for the physical line and a separate
 *   DIGITAL fulfillment for the digital one, each line in its own;
 * - a digital line sold more than once, or a sale with digital products and no
 *   buyer email, is rejected online and kept with a warning offline;
 * - the storefront can send no fulfillment for an all-digital cart, but not
 *   for one with physical lines (FULFILLMENT_TYPE_REQUIRED).
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createOrderTransaction } from '@/features/sales/services/create-order-transaction.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'digital-fulfillments-test@example.com'

let userId: string
let storeId: string
let branchId: string
let ebook: { productId: string; variantId: string }
let mug: { productId: string; variantId: string }

async function cleanup() {
  const email = OWNER_EMAIL
  const where = { order: { store: { owner: { email } } } }
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

async function createProduct(name: string, isDigital: boolean) {
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name, slug: name.toLowerCase(), storeId, isDigital },
  })
  // Unlimited, like every digital product (and this mug, so stock doesn't get in the way)
  const variant = await prisma.productVariant.create({
    data: { sku: name.toUpperCase(), price: 1000, productId: product.id, storeId: product.storeId, trackInventory: false },
  })
  return { productId: product.id, variantId: variant.id }
}

function line(product: { productId: string; variantId: string }, quantity = 1) {
  return { ...product, quantity, price: 1000 }
}

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [line(ebook)],
    payments: [{ method: 'CASH', amount: 1000 }],
    customerEmail: 'buyer@example.com',
    ...overrides,
  }
}

async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    expect(error).toBeInstanceOf(PosOrderError)
    return (error as Error).message
  }
}

async function fulfillmentsOf(orderId: string) {
  return prisma.orderFulfillment.findMany({
    where: { orderId },
    select: { id: true, type: true, status: true, digitalStatus: true, items: { select: { variantId: true } } },
    orderBy: { createdAt: 'asc' },
  })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'digital-fulfillments', supabaseId: 'digital-fulfillments' } })
  const store = await prisma.store.create({ data: { name: 'Digital Fulfillments', subdomain: 'digital-fulfillments-test', ownerId: user.id } })
  const branch = await prisma.branch.create({
    data: { name: 'Main', storeId: store.id, isMain: true, supportsDelivery: true, supportsPickup: true, deliveryFlatRate: 500 },
  })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  userId = user.id
  storeId = store.id
  branchId = branch.id
  ebook = await createProduct('Ebook', true)
  mug = await createProduct('Taza', false)
})

afterAll(cleanup)

describe('digital fulfillments — POS', () => {
  it('makes an all-digital sale one DIGITAL fulfillment with no shipping', async () => {
    const result = await createPosOrderService(userId, sale({ fulfillmentType: 'DELIVERY' }))

    const fulfillments = await fulfillmentsOf(result.orderId)
    expect(fulfillments).toHaveLength(1)
    expect(fulfillments[0].type).toBe('DIGITAL')
    expect(fulfillments[0].digitalStatus).toBe('PENDING')
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId }, select: { shippingTotal: true, total: true } })
    expect(order.shippingTotal.toNumber()).toBe(0)
    expect(order.total.toNumber()).toBe(1000)
  })

  it('splits a mixed sale: counter pickup for the mug, DIGITAL for the ebook', async () => {
    const result = await createPosOrderService(
      userId,
      sale({ items: [line(mug), line(ebook)], payments: [{ method: 'CASH', amount: 2000 }] }),
    )

    const fulfillments = await fulfillmentsOf(result.orderId)
    expect(fulfillments).toHaveLength(2)
    const pickup = fulfillments.find((f) => f.type === 'PICKUP')
    const digital = fulfillments.find((f) => f.type === 'DIGITAL')
    expect(pickup?.items.map((i) => i.variantId)).toEqual([mug.variantId])
    expect(pickup?.status).toBe('COMPLETED')
    expect(digital?.items.map((i) => i.variantId)).toEqual([ebook.variantId])
    expect(digital?.digitalStatus).toBe('PENDING')
  })

  it('rejects a digital product sold more than once', async () => {
    expect(await rejectionOf(createPosOrderService(userId, sale({ items: [line(ebook, 2)], payments: [{ method: 'CASH', amount: 2000 }] }))))
      .toBe(ORDER_ERROR_MESSAGES.DIGITAL_QUANTITY_MAX)
    expect(
      await rejectionOf(
        createPosOrderService(userId, sale({ items: [line(ebook), line(ebook)], payments: [{ method: 'CASH', amount: 2000 }] })),
      ),
    ).toBe(ORDER_ERROR_MESSAGES.DIGITAL_QUANTITY_MAX)
  })

  it('rejects digital products without a buyer email', async () => {
    expect(await rejectionOf(createPosOrderService(userId, sale({ customerEmail: undefined }))))
      .toBe(ORDER_ERROR_MESSAGES.DIGITAL_EMAIL_REQUIRED)
  })

  it('keeps an offline sale with both problems, with warnings', async () => {
    const result = await createPosOrderService(
      userId,
      sale({
        items: [line(ebook, 2)],
        payments: [{ method: 'CASH', amount: 2000 }],
        customerEmail: undefined,
        clientReferenceId: crypto.randomUUID(),
        offlineQueuedAt: new Date().toISOString(),
      }),
    )

    // Offline warnings live on the CREATED event
    const created = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'CREATED' }, select: { metadata: true } })
    const warnings = ((created.metadata as { offline?: { warnings?: { code: string }[] } }).offline?.warnings ?? [])
    const codes = warnings.map((warning) => warning.code)
    expect(codes).toContain('DIGITAL_QUANTITY_ADJUSTED')
    expect(codes).toContain('DIGITAL_EMAIL_MISSING')
  })
})

describe('digital fulfillments — storefront', () => {
  function onlineOrder(items: ReturnType<typeof line>[], fulfillmentType?: 'PICKUP') {
    return createOrderTransaction({
      channel: 'STOREFRONT',
      actorUserId: null,
      orderInput: {
        storeId,
        branchId,
        items,
        checkoutMode: 'RESERVED',
        payments: [],
        customerName: 'Comprador',
        customerEmail: 'buyer@example.com',
        fulfillmentType,
      },
    })
  }

  it('takes an all-digital cart with no fulfillment', async () => {
    const result = await onlineOrder([line(ebook)])
    const fulfillments = await fulfillmentsOf(result.orderId)
    expect(fulfillments.map((f) => f.type)).toEqual(['DIGITAL'])
  })

  it('asks for pickup or delivery when there are physical lines', async () => {
    expect(await rejectionOf(onlineOrder([line(mug), line(ebook)]))).toBe(ORDER_ERROR_MESSAGES.FULFILLMENT_TYPE_REQUIRED)
  })

  it('splits a mixed cart with pickup', async () => {
    const result = await onlineOrder([line(mug), line(ebook)], 'PICKUP')
    const types = (await fulfillmentsOf(result.orderId)).map((f) => f.type).sort()
    expect(types).toEqual(['DIGITAL', 'PICKUP'])
  })
})
