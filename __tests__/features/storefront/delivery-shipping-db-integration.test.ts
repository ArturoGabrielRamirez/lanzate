/**
 * Delivery Shipping DB Integration Tests — Task Group 8.3
 *
 * Critical gap: verifies that DELIVERY orders have shippingTotal and total
 * correctly written to the database after the createStorefrontOrderData bug fix.
 *
 * All tests use a real Prisma connection against the test database.
 * Products use trackInventory: false so no VariantInventory or
 * InventoryReservation records are required.
 *
 * Tests:
 *   1. Branch deliveryFlatRate is applied: shippingTotal = rate, total = subtotal + rate
 *   2. Store-level shippingFlatRate is used when branch has no rate (precedence fallback)
 *   3. Shipping is waived when subtotal meets the branch deliveryFreeAbove threshold
 */
import { Prisma } from '@prisma/client'
import { describe, it, expect, beforeAll, afterAll } from 'bun:test'

import { createStorefrontOrderData } from '@/features/storefront/orders/data/create-storefront-order.data'
import { prisma } from '@/lib/prisma'

// ── Unique fixture identifiers ────────────────────────────────────────────────

const TEST_EMAIL = 'delivery-shipping-integ@test.com'
const TEST_SUBDOMAIN = 'delivery-shipping-integ'

let storeId: string
let branchWithRateId: string    // deliveryFlatRate: 200, no threshold
let branchNoRateId: string      // no rate (store-level fallback test)
let branchWithThresholdId: string // deliveryFlatRate: 200, deliveryFreeAbove: 300

// One product + variant per scenario to avoid SKU collisions
let productAId: string
let variantAId: string  // price: 500 — used with branchWithRate
let productBId: string
let variantBId: string  // price: 300 — used with branchNoRate
let productCId: string
let variantCId: string  // price: 400 — used with branchWithThreshold (400 >= 300 → free)

// ── Setup ─────────────────────────────────────────────────────────────────────

beforeAll(async () => {
    // Clean up any leftovers from a previous run
    await prisma.orderItem.deleteMany({ where: { order: { store: { subdomain: TEST_SUBDOMAIN } } } })
    await prisma.orderFulfillment.deleteMany({ where: { order: { store: { subdomain: TEST_SUBDOMAIN } } } })
    await prisma.order.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } })
    await prisma.productVariant.deleteMany({ where: { product: { store: { subdomain: TEST_SUBDOMAIN } } } })
    await prisma.product.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } })
    await prisma.branch.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } })
    await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } })
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } })

    // Seed user
    const user = await prisma.user.create({
        data: {
            email: TEST_EMAIL,
            username: 'deliveryshippinginteg',
            supabaseId: 'supabase-delivery-shipping-integ',
        },
    })

    // Seed store
    const store = await prisma.store.create({
        data: {
            name: 'Delivery Shipping Integration Store',
            subdomain: TEST_SUBDOMAIN,
            ownerId: user.id,
        },
    })
    storeId = store.id

    // Branch 1: deliveryFlatRate = 200, no free-shipping threshold
    const branchWithRate = await prisma.branch.create({
        data: {
            name: 'Branch With Rate',
            storeId,
            supportsDelivery: true,
            deliveryFlatRate: new Prisma.Decimal(200),
            deliveryFreeAbove: null,
        },
    })
    branchWithRateId = branchWithRate.id

    // Branch 2: no branch-level rate (store-level fallback applies)
    const branchNoRate = await prisma.branch.create({
        data: {
            name: 'Branch No Rate',
            storeId,
            supportsDelivery: true,
            deliveryFlatRate: null,
            deliveryFreeAbove: null,
        },
    })
    branchNoRateId = branchNoRate.id

    // Branch 3: deliveryFlatRate = 200, deliveryFreeAbove = 300
    const branchWithThreshold = await prisma.branch.create({
        data: {
            name: 'Branch With Threshold',
            storeId,
            supportsDelivery: true,
            deliveryFlatRate: new Prisma.Decimal(200),
            deliveryFreeAbove: new Prisma.Decimal(300),
        },
    })
    branchWithThresholdId = branchWithThreshold.id

    // Product A — variant price: 500 (for test 1)
    const productA = await prisma.product.create({
        data: { name: 'Product A', slug: 'prod-shipping-integ-a', storeId, trackInventory: false },
    })
    productAId = productA.id
    const variantA = await prisma.productVariant.create({
        data: { sku: 'SHIPPING-INTEG-A', price: new Prisma.Decimal(500), productId: productAId },
    })
    variantAId = variantA.id

    // Product B — variant price: 300 (for test 2, store fallback)
    const productB = await prisma.product.create({
        data: { name: 'Product B', slug: 'prod-shipping-integ-b', storeId, trackInventory: false },
    })
    productBId = productB.id
    const variantB = await prisma.productVariant.create({
        data: { sku: 'SHIPPING-INTEG-B', price: new Prisma.Decimal(300), productId: productBId },
    })
    variantBId = variantB.id

    // Product C — variant price: 400 (for test 3, threshold 300, 400 >= 300 → free)
    const productC = await prisma.product.create({
        data: { name: 'Product C', slug: 'prod-shipping-integ-c', storeId, trackInventory: false },
    })
    productCId = productC.id
    const variantC = await prisma.productVariant.create({
        data: { sku: 'SHIPPING-INTEG-C', price: new Prisma.Decimal(400), productId: productCId },
    })
    variantCId = variantC.id
})

afterAll(async () => {
    await prisma.orderItem.deleteMany({ where: { order: { store: { subdomain: TEST_SUBDOMAIN } } } })
    await prisma.orderFulfillment.deleteMany({ where: { order: { store: { subdomain: TEST_SUBDOMAIN } } } })
    await prisma.order.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } })
    await prisma.productVariant.deleteMany({ where: { product: { store: { subdomain: TEST_SUBDOMAIN } } } })
    await prisma.product.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } })
    await prisma.branch.deleteMany({ where: { store: { subdomain: TEST_SUBDOMAIN } } })
    await prisma.store.deleteMany({ where: { subdomain: TEST_SUBDOMAIN } })
    await prisma.user.deleteMany({ where: { email: TEST_EMAIL } })
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('createStorefrontOrderData — DELIVERY shippingTotal written to DB', () => {
    it('applies branch deliveryFlatRate: shippingTotal = 200 and total = subtotal + 200', async () => {
        // Subtotal: 500 (1 × price 500). Branch rate: 200. No threshold.
        // Expected: shippingTotal = 200, total = 700
        const result = await createStorefrontOrderData({
            userId: null,
            storeShippingFlatRate: null,
            storeShippingFreeAbove: null,
            taxRate: 0,
            minimumOrderAmount: null,
            input: {
                storeId,
                branchId: branchWithRateId,
                customerName: 'Buyer A',
                customerEmail: 'buyer-a@test.com',
                fulfillment: {
                    type: 'DELIVERY',
                    address: { street: '123 Test St', city: 'Buenos Aires' },
                },
                items: [{ variantId: variantAId, productId: productAId, quantity: 1 }],
            },
        })

        // Verify the returned total from the function
        expect(result.total).toBe(700)

        // Verify both shippingTotal and total are correctly persisted in the DB
        const dbOrder = await prisma.order.findUnique({
            where: { id: result.orderId },
            select: { shippingTotal: true, total: true, subtotal: true },
        })

        expect(dbOrder).not.toBeNull()
        expect(dbOrder!.subtotal.toNumber()).toBe(500)
        expect(dbOrder!.shippingTotal.toNumber()).toBe(200)
        expect(dbOrder!.total.toNumber()).toBe(700)
    })

    it('falls back to store-level shippingFlatRate when branch has no delivery rate', async () => {
        // Subtotal: 300 (1 × price 300). Branch has no rate. Store rate: 150.
        // Expected: shippingTotal = 150, total = 450
        const result = await createStorefrontOrderData({
            userId: null,
            storeShippingFlatRate: 150,
            storeShippingFreeAbove: null,
            taxRate: 0,
            minimumOrderAmount: null,
            input: {
                storeId,
                branchId: branchNoRateId,
                customerName: 'Buyer B',
                customerEmail: 'buyer-b@test.com',
                fulfillment: {
                    type: 'DELIVERY',
                    address: { street: '456 Test Ave', city: 'Córdoba' },
                },
                items: [{ variantId: variantBId, productId: productBId, quantity: 1 }],
            },
        })

        expect(result.total).toBe(450)

        const dbOrder = await prisma.order.findUnique({
            where: { id: result.orderId },
            select: { shippingTotal: true, total: true, subtotal: true },
        })

        expect(dbOrder!.subtotal.toNumber()).toBe(300)
        expect(dbOrder!.shippingTotal.toNumber()).toBe(150)
        expect(dbOrder!.total.toNumber()).toBe(450)
    })

    it('waives shipping when subtotal meets the branch deliveryFreeAbove threshold', async () => {
        // Subtotal: 400 (1 × price 400). Branch rate: 200, threshold: 300.
        // 400 >= 300 → shippingTotal = 0, total = 400
        const result = await createStorefrontOrderData({
            userId: null,
            storeShippingFlatRate: null,
            storeShippingFreeAbove: null,
            taxRate: 0,
            minimumOrderAmount: null,
            input: {
                storeId,
                branchId: branchWithThresholdId,
                customerName: 'Buyer C',
                customerEmail: 'buyer-c@test.com',
                fulfillment: {
                    type: 'DELIVERY',
                    address: { street: '789 Test Blvd', city: 'Rosario' },
                },
                items: [{ variantId: variantCId, productId: productCId, quantity: 1 }],
            },
        })

        expect(result.total).toBe(400)

        const dbOrder = await prisma.order.findUnique({
            where: { id: result.orderId },
            select: { shippingTotal: true, total: true, subtotal: true },
        })

        expect(dbOrder!.subtotal.toNumber()).toBe(400)
        // shippingTotal must be 0 because subtotal (400) meets the threshold (300)
        expect(dbOrder!.shippingTotal.toNumber()).toBe(0)
        expect(dbOrder!.total.toNumber()).toBe(400)
    })
})
