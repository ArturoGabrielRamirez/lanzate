import { Prisma } from '@prisma/client'
import { describe, it, expect, beforeAll, afterAll } from 'bun:test'

import { createStorefrontOrderData } from '@/features/storefront/orders/data/create-storefront-order.data'
import { prisma } from '@/lib/prisma'

const testUserEmail = 'storefront-order-test@example.com'
const testStoreSubdomain = 'storefront-order-test-store'

let testUserId: string
let testStoreId: string
let testBranchId: string
let testProductId: string
let testVariantId: string

beforeAll(async () => {
  await prisma.$executeRaw(
    Prisma.sql`DELETE FROM inventory_reservations WHERE order_id IN (SELECT o.id FROM orders o JOIN users u ON o.user_id = u.id WHERE u.email = ${testUserEmail})`
  )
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
    where: { variant: { product: { store: { subdomain: testStoreSubdomain } } } },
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
      username: 'storefronttest',
      supabaseId: 'storefront-test-id',
    },
  })
  testUserId = user.id

  const store = await prisma.store.create({
    data: {
      name: 'Storefront Test Store',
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
      name: 'SF Product',
      slug: 'sf-product',
      storeId: store.id,
      trackInventory: true,
    },
  })
  testProductId = product.id

  const variant = await prisma.productVariant.create({
    data: { sku: 'SF-001', price: 10, productId: product.id },
  })
  testVariantId = variant.id

  await prisma.variantInventory.create({
    data: { variantId: variant.id, branchId: branch.id, quantity: 10 },
  })
})

afterAll(async () => {
  await prisma.$executeRaw(
    Prisma.sql`DELETE FROM inventory_reservations WHERE order_id IN (SELECT o.id FROM orders o JOIN users u ON o.user_id = u.id WHERE u.email = ${testUserEmail})`
  )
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
    where: { variant: { product: { store: { subdomain: testStoreSubdomain } } } },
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

describe('createStorefrontOrderData', () => {
  it('should create storefront order and reserve stock without deducting inventory', async () => {
    const result = await createStorefrontOrderData({
      userId: testUserId,
      storeShippingFlatRate: null,
      storeShippingFreeAbove: null,
      taxRate: 0,
      minimumOrderAmount: null,
      input: {
        storeId: testStoreId,
        branchId: testBranchId,
        fulfillment: { type: 'PICKUP' },
        items: [
          { variantId: testVariantId, productId: testProductId, quantity: 3 },
        ],
      },
    })

    expect(result.orderId).toBeDefined()
    expect(result.paymentStatus).toBe('UNPAID')

    const rows = await prisma.$queryRaw<
      { quantity: number; status: string }[]
    >(
      Prisma.sql`SELECT quantity, status FROM inventory_reservations WHERE order_id = ${result.orderId} AND variant_id = ${testVariantId} LIMIT 1`
    )

    expect(rows[0]?.status).toBe('ACTIVE')
    expect(rows[0]?.quantity).toBe(3)

    const inventory = await prisma.variantInventory.findUnique({
      where: {
        variantId_branchId: { variantId: testVariantId, branchId: testBranchId },
      },
    })
    expect(inventory?.quantity).toBe(10)
  })

  it('should prevent over-reserving beyond available stock', async () => {
    // Existing reservation from previous test: 3 out of 10, leaving 7 available
    try {
      await createStorefrontOrderData({
        userId: testUserId,
        storeShippingFlatRate: null,
        storeShippingFreeAbove: null,
        taxRate: 0,
        minimumOrderAmount: null,
        input: {
          storeId: testStoreId,
          branchId: testBranchId,
          fulfillment: { type: 'PICKUP' },
          items: [
            { variantId: testVariantId, productId: testProductId, quantity: 8 },
          ],
        },
      })
      throw new Error('Expected insufficient stock error')
    } catch (error) {
      expect((error as Error).message).toContain('Insufficient stock')
    }
  })
})
