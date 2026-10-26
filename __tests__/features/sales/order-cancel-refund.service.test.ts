import { Prisma } from '@prisma/client'
import { describe, it, expect, beforeAll, afterAll } from 'bun:test'

import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { createStorefrontOrderData } from '@/features/storefront/orders/data/create-storefront-order.data'
import { prisma } from '@/lib/prisma'

const testUserEmail = 'order-cancel-refund-test@example.com'
const testStoreSubdomain = 'order-cancel-refund-test-store'

let testUserId: string
let testStoreId: string
let testBranchId: string
let testProductId: string
let testVariantId: string

function deleteReservationsForUser(email: string) {
  return prisma.$executeRaw(
    Prisma.sql`DELETE FROM inventory_reservations WHERE order_id IN (SELECT o.id FROM orders o JOIN users u ON o.user_id = u.id WHERE u.email = ${email})`
  )
}

function getReservation(orderId: string, variantId: string) {
  return prisma.$queryRaw<
    { status: string; quantity: number }[]
  >(
    Prisma.sql`SELECT status, quantity FROM inventory_reservations WHERE order_id = ${orderId} AND variant_id = ${variantId} LIMIT 1`
  ).then((rows) => rows[0] ?? null)
}

beforeAll(async () => {
  await prisma.inventoryMovement.deleteMany({
    where: { branch: { store: { subdomain: testStoreSubdomain } } },
  })
  await deleteReservationsForUser(testUserEmail)
  await prisma.orderRefund.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderEvent.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderCancellation.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderItem.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderFulfillment.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.order.deleteMany({
    where: { user: { email: testUserEmail } },
  })
  await prisma.variantInventory.deleteMany({
    where: {
      variant: { product: { store: { subdomain: testStoreSubdomain } } },
    },
  })
  await prisma.productVariant.deleteMany({
    where: { product: { store: { subdomain: testStoreSubdomain } } },
  })
  await prisma.product.deleteMany({
    where: { store: { subdomain: testStoreSubdomain } },
  })
  await prisma.branch.deleteMany({
    where: { store: { subdomain: testStoreSubdomain } },
  })
  await prisma.store.deleteMany({
    where: { subdomain: testStoreSubdomain },
  })
  await prisma.user.deleteMany({
    where: { email: testUserEmail },
  })

  const user = await prisma.user.create({
    data: {
      email: testUserEmail,
      username: 'ordertest',
      supabaseId: 'order-test-id',
    },
  })
  testUserId = user.id

  const store = await prisma.store.create({
    data: {
      name: 'Order Test Store',
      subdomain: testStoreSubdomain,
      ownerId: user.id,
    },
  })
  testStoreId = store.id

  const branch = await prisma.branch.create({
    data: { name: 'Main Branch', storeId: store.id, isMain: true },
  })
  testBranchId = branch.id

  const product = await prisma.product.create({
    data: {
      name: 'Order Product',
      slug: 'order-product',
      storeId: store.id,
      trackInventory: true,
    },
  })
  testProductId = product.id

  const variant = await prisma.productVariant.create({
    data: { sku: 'ORDER-001', price: 100, productId: product.id },
  })
  testVariantId = variant.id

  await prisma.variantInventory.create({
    data: { variantId: variant.id, branchId: branch.id, quantity: 10 },
  })
})

afterAll(async () => {
  await prisma.inventoryMovement.deleteMany({
    where: { branch: { store: { subdomain: testStoreSubdomain } } },
  })
  await deleteReservationsForUser(testUserEmail)
  await prisma.orderRefund.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderEvent.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderCancellation.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderItem.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.orderFulfillment.deleteMany({
    where: { order: { user: { email: testUserEmail } } },
  })
  await prisma.order.deleteMany({
    where: { user: { email: testUserEmail } },
  })
  await prisma.variantInventory.deleteMany({
    where: {
      variant: { product: { store: { subdomain: testStoreSubdomain } } },
    },
  })
  await prisma.productVariant.deleteMany({
    where: { product: { store: { subdomain: testStoreSubdomain } } },
  })
  await prisma.product.deleteMany({
    where: { store: { subdomain: testStoreSubdomain } },
  })
  await prisma.branch.deleteMany({
    where: { store: { subdomain: testStoreSubdomain } },
  })
  await prisma.store.deleteMany({
    where: { subdomain: testStoreSubdomain },
  })
  await prisma.user.deleteMany({
    where: { email: testUserEmail },
  })
})

describe('Order cancellation + refunds', () => {
  it('should cancel storefront order and release reservations', async () => {
    const sf = await createStorefrontOrderData({
      userId: testUserId,
      storeShippingFlatRate: null,
      storeShippingFreeAbove: null,
      taxRate: 0,
      minimumOrderAmount: null,
      input: {
        storeId: testStoreId,
        branchId: testBranchId,
        fulfillment: { type: 'PICKUP' },
        items: [{ variantId: testVariantId, productId: testProductId, quantity: 2 }],
      },
    })

    const reservationBefore = await getReservation(sf.orderId, testVariantId)
    expect(reservationBefore?.status).toBe('ACTIVE')

    await cancelOrderService({
      orderId: sf.orderId,
      cancelledByUserId: testUserId,
      stockReturnMode: 'NONE',
      reasonText: 'customer_changed_mind',
    })

    const reservationAfter = await getReservation(sf.orderId, testVariantId)
    expect(reservationAfter?.status).toBe('RELEASED')
  })

  it('should cancel POS-deducted order and restock inventory when requested', async () => {
    const pos = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: testVariantId, productId: testProductId, quantity: 3, price: 1 }],
    })

    const inventoryAfterSale = await prisma.variantInventory.findUnique({
      where: {
        variantId_branchId: { variantId: testVariantId, branchId: testBranchId },
      },
    })
    expect(inventoryAfterSale?.quantity).toBe(7)

    await cancelOrderService({
      orderId: pos.orderId,
      cancelledByUserId: testUserId,
      stockReturnMode: 'RESTOCK_ALL',
      reasonText: 'void_sale',
    })

    const inventoryAfterCancel = await prisma.variantInventory.findUnique({
      where: {
        variantId_branchId: { variantId: testVariantId, branchId: testBranchId },
      },
    })
    expect(inventoryAfterCancel?.quantity).toBe(10)

    const movement = await prisma.inventoryMovement.findFirst({
      where: { orderId: pos.orderId, type: 'CANCEL_RESTOCK' },
    })
    expect(movement).toBeDefined()
    expect(movement?.quantityDelta).toBe(3)
  })

  it('should update paymentStatus when refunds are recorded', async () => {
    const pos = await createPosOrderService(testUserId, {
      storeId: testStoreId,
      branchId: testBranchId,
      items: [{ variantId: testVariantId, productId: testProductId, quantity: 1, price: 1 }],
    })

    // Simulate paid order
    await prisma.order.update({
      where: { id: pos.orderId },
      data: { paidTotal: new Prisma.Decimal(100), paymentStatus: 'PAID' },
    })

    await createOrderRefundService({
      orderId: pos.orderId,
      amount: new Prisma.Decimal(20),
      actorUserId: testUserId,
      reason: 'partial_refund',
    })

    const afterPartial = await prisma.order.findUnique({ where: { id: pos.orderId } })
    expect(afterPartial?.paymentStatus).toBe('PARTIALLY_REFUNDED')

    await createOrderRefundService({
      orderId: pos.orderId,
      amount: new Prisma.Decimal(80),
      actorUserId: testUserId,
      reason: 'full_refund',
    })

    const afterFull = await prisma.order.findUnique({ where: { id: pos.orderId } })
    expect(afterFull?.paymentStatus).toBe('REFUNDED')
  })
})
