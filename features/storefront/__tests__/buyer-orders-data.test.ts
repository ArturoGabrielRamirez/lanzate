/**
 * Buyer Orders Data Layer Tests — Task Group 1.1
 *
 * Tests for data functions introduced in the Buyer History & Identity spec.
 * Uses mocked Prisma — no live database required.
 *
 * Tests:
 *   1. getBuyerOrdersData filters by userId AND storeId, online orders only
 *   2. getBuyerOrdersData returns total count alongside the page slice
 *   3. getStorefrontOrderTrackingData finds only online orders of the URL's
 *      store and never sends the user id, the email or internal notes (A6)
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
    },
  },
}))

import { getBuyerOrdersData } from '@/features/storefront/orders/data/get-buyer-orders.data'
import { getStorefrontOrderTrackingData } from '@/features/storefront/orders/data/get-storefront-order-tracking.data'
import { prisma } from '@/lib/prisma'

// ── Typed mocks ───────────────────────────────────────────────────────────────

const mockPrisma = prisma as unknown as {
  order: {
    findMany: ReturnType<typeof vi.fn>
    findFirst: ReturnType<typeof vi.fn>
    count: ReturnType<typeof vi.fn>
  }
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const MOCK_ORDER_ROW = {
  id: 'order-1',
  saleNumber: 1,
  createdAt: new Date('2026-01-01T10:00:00Z'),
  total: { toNumber: () => 250 },
  currency: 'ARS',
  lifecycleStatus: 'OPEN',
  branch: { phone: '1155551234', name: 'Sucursal Norte' },
}

const MOCK_TRACKING_ORDER = {
  id: 'order-123',
  saleNumber: 5,
  lifecycleStatus: 'OPEN',
  paymentStatus: 'UNPAID',
  currency: 'ARS',
  // The receipt of the order is built from these totals: 400 of items plus 100 of shipping
  subtotal: { toNumber: () => 400 },
  discountTotal: { toNumber: () => 0 },
  taxTotal: { toNumber: () => 0 },
  shippingTotal: { toNumber: () => 100 },
  surchargeTotal: { toNumber: () => 0 },
  total: { toNumber: () => 500 },
  userId: 'user-abc',
  customerEmail: 'buyer@example.com',
  branch: {
    id: 'branch-1',
    name: 'Sucursal Centro',
    phone: null,
    paymentMethods: [],
  },
  items: [
    {
      id: 'item-1',
      productNameSnapshot: 'Producto A',
      quantity: 2,
      unitPrice: { toNumber: () => 200 },
      lineDiscount: { toNumber: () => 0 },
      lineTotal: { toNumber: () => 400 },
    },
  ],
  events: [
    {
      id: 'ev-1',
      type: 'CREATED',
      createdAt: new Date('2026-01-01T10:00:00Z'),
      message: null,
      from: null,
      to: null,
    },
  ],
  fulfillments: [{ type: 'PICKUP' }],
  payments: [],
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getBuyerOrdersData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('filters orders by userId AND storeId, leaving POS sales out', async () => {
    mockPrisma.order.findMany.mockResolvedValue([MOCK_ORDER_ROW])
    mockPrisma.order.count.mockResolvedValue(1)

    await getBuyerOrdersData('user-abc', 'store-xyz', 1)

    expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-abc', storeId: 'store-xyz', channel: 'STOREFRONT' },
      })
    )
    expect(mockPrisma.order.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-abc', storeId: 'store-xyz', channel: 'STOREFRONT' },
      })
    )
  })

  it('returns total count alongside the page slice', async () => {
    mockPrisma.order.findMany.mockResolvedValue([MOCK_ORDER_ROW])
    mockPrisma.order.count.mockResolvedValue(42)

    const result = await getBuyerOrdersData('user-abc', 'store-xyz', 1)

    expect(result.total).toBe(42)
    expect(result.orders).toHaveLength(1)
    expect(result.orders[0]!.id).toBe('order-1')
  })
})

describe('getStorefrontOrderTrackingData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('looks the order up only among online orders of the store in the URL', async () => {
    mockPrisma.order.findFirst.mockResolvedValue(MOCK_TRACKING_ORDER)

    await getStorefrontOrderTrackingData('order-123', 'mi-tienda')

    expect(mockPrisma.order.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'order-123', channel: 'STOREFRONT', store: { subdomain: 'mi-tienda' } },
      })
    )
  })

  it('returns null when the order is not an online order of that store', async () => {
    mockPrisma.order.findFirst.mockResolvedValue(null)

    expect(await getStorefrontOrderTrackingData('order-123', 'otra-tienda')).toBeNull()
  })

  it('never sends the user id or the email', async () => {
    mockPrisma.order.findFirst.mockResolvedValue(MOCK_TRACKING_ORDER)

    const result = await getStorefrontOrderTrackingData('order-123', 'mi-tienda')

    expect(result).not.toBeNull()
    expect(result).not.toHaveProperty('userId')
    expect(result).not.toHaveProperty('customerEmail')
    expect(JSON.stringify(result)).not.toContain('buyer@example.com')
    expect(result!.canClaimAccount).toBe(false)
  })

  it('offers the account banner only for a guest order with an email', async () => {
    mockPrisma.order.findFirst.mockResolvedValue({ ...MOCK_TRACKING_ORDER, userId: null })
    expect((await getStorefrontOrderTrackingData('order-123', 'mi-tienda'))!.canClaimAccount).toBe(true)

    mockPrisma.order.findFirst.mockResolvedValue({ ...MOCK_TRACKING_ORDER, userId: null, customerEmail: null })
    expect((await getStorefrontOrderTrackingData('order-123', 'mi-tienda'))!.canClaimAccount).toBe(false)
  })

  it('leaves internal notes and free-text event fields out of the timeline', async () => {
    mockPrisma.order.findFirst.mockResolvedValue({
      ...MOCK_TRACKING_ORDER,
      events: [
        ...MOCK_TRACKING_ORDER.events,
        {
          id: 'ev-2',
          type: 'NOTE_ADDED',
          createdAt: new Date('2026-01-01T10:01:00Z'),
          message: 'Stock notes recorded by the sale (expired units sold or lots short).',
          from: null,
          to: null,
          metadata: { stockWarnings: [{ kind: 'EXPIRED_SOLD' }] },
        },
        {
          id: 'ev-3',
          type: 'CANCELLED',
          createdAt: new Date('2026-01-01T10:02:00Z'),
          message: null,
          from: { lifecycleStatus: 'OPEN' },
          to: { lifecycleStatus: 'CANCELLED', reasonCode: 'OTHER', reasonText: 'Cliente pesado, no venderle' },
          metadata: null,
        },
      ],
    })

    const result = await getStorefrontOrderTrackingData('order-123', 'mi-tienda')

    expect(result!.events.map((e) => e.eventType)).toEqual(['CREATED', 'CANCELLED'])
    expect(result!.events[1]!.to).toEqual({ lifecycleStatus: 'CANCELLED' })
    const serialized = JSON.stringify(result)
    expect(serialized).not.toContain('Stock notes')
    expect(serialized).not.toContain('no venderle')
  })
})
