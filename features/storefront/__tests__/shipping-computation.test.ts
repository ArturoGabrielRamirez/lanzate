/**
 * Shipping Computation Tests — Task Group 6.1
 *
 * Tests for computeShippingTotal, the pure helper that determines the shipping
 * charge for a storefront order based on fulfillment type, effective rates, and
 * free-shipping thresholds.
 *
 * Tests:
 *   1. PICKUP fulfillment → shippingTotal = 0 regardless of effective rate
 *   2. DELIVERY + effectiveRate = 200, no threshold → shippingTotal = 200
 *   3. DELIVERY + effectiveRate = 200, threshold = 500, subtotal = 600 → shippingTotal = 0 (threshold reached)
 *   4. branch deliveryFlatRate = 500, store shippingFlatRate = 200 → effectiveRate = 500 (branch takes precedence)
 */

import { describe, expect, it, vi } from 'vitest'

// ── Mocks ─────────────────────────────────────────────────────────────────────
// Required because create-storefront-order.data.ts imports prisma at module level.

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(),
    $executeRaw: vi.fn(),
    branch: { findUnique: vi.fn() },
    order: { create: vi.fn() },
    orderFulfillment: { create: vi.fn() },
    orderItem: { create: vi.fn() },
    productVariant: { findUnique: vi.fn(), findMany: vi.fn() },
    product: { findMany: vi.fn() },
    inventoryReservation: { create: vi.fn() },
    orderEvent: { create: vi.fn() },
  },
}))

vi.mock('@/features/sales/data/create-inventory-reservation.data', () => ({
  createInventoryReservation: vi.fn(),
}))

vi.mock('@/features/sales/data/get-last-sale-number.data', () => ({
  getLastSaleNumberData: vi.fn(),
}))

vi.mock('@/features/sales/data/get-variant-prices.data', () => ({
  getVariantPricesData: vi.fn(),
}))

vi.mock('@/features/sales/utils/create-order-event-data', () => ({
  createOrderEventData: vi.fn(),
}))

vi.mock('@/features/storefront/orders/data/get-available-quantity.data', () => ({
  computeAvailableQuantity: vi.fn(),
}))

import { computeShippingTotal } from '@/features/storefront/orders/data/create-storefront-order.data'

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('computeShippingTotal', () => {
  it('returns 0 when fulfillmentType is PICKUP regardless of configured rates', () => {
    const result = computeShippingTotal({
      fulfillmentType: 'PICKUP',
      subtotal: 300,
      branchDeliveryFlatRate: 200,
      branchDeliveryFreeAbove: null,
      storeShippingFlatRate: 150,
      storeShippingFreeAbove: null,
    })

    expect(result).toBe(0)
  })

  it('returns the effective rate when DELIVERY and no free-shipping threshold is set', () => {
    const result = computeShippingTotal({
      fulfillmentType: 'DELIVERY',
      subtotal: 300,
      branchDeliveryFlatRate: null,
      branchDeliveryFreeAbove: null,
      storeShippingFlatRate: 200,
      storeShippingFreeAbove: null,
    })

    expect(result).toBe(200)
  })

  it('returns 0 when DELIVERY and subtotal meets the free-shipping threshold', () => {
    // subtotal (600) >= threshold (500) → free shipping applies
    const result = computeShippingTotal({
      fulfillmentType: 'DELIVERY',
      subtotal: 600,
      branchDeliveryFlatRate: null,
      branchDeliveryFreeAbove: null,
      storeShippingFlatRate: 200,
      storeShippingFreeAbove: 500,
    })

    expect(result).toBe(0)
  })

  it('uses branch deliveryFlatRate over store shippingFlatRate when both are set', () => {
    // branch rate (500) takes precedence over store rate (200)
    const result = computeShippingTotal({
      fulfillmentType: 'DELIVERY',
      subtotal: 100,
      branchDeliveryFlatRate: 500,
      branchDeliveryFreeAbove: null,
      storeShippingFlatRate: 200,
      storeShippingFreeAbove: null,
    })

    expect(result).toBe(500)
  })
})
