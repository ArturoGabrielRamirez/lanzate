/**
 * Buyer Orders Data Layer Tests — Task Group 1.1
 *
 * Tests for data functions introduced in the Buyer History & Identity spec.
 * Uses mocked Prisma — no live database required.
 *
 * Tests:
 *   1. getBuyerOrdersData filters by both userId AND storeId
 *   2. getBuyerOrdersData returns total count alongside the page slice
 *   3. getStorefrontOrderTrackingData now returns userId and customerEmail fields
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => ({
  prisma: {
    order: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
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
    findUnique: ReturnType<typeof vi.fn>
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

  it('filters orders by both userId AND storeId', async () => {
    mockPrisma.order.findMany.mockResolvedValue([MOCK_ORDER_ROW])
    mockPrisma.order.count.mockResolvedValue(1)

    await getBuyerOrdersData('user-abc', 'store-xyz', 1)

    expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-abc', storeId: 'store-xyz' },
      })
    )
    expect(mockPrisma.order.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-abc', storeId: 'store-xyz' },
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

  it('returns userId and customerEmail fields in the result', async () => {
    mockPrisma.order.findUnique.mockResolvedValue(MOCK_TRACKING_ORDER)

    const result = await getStorefrontOrderTrackingData('order-123')

    expect(result).not.toBeNull()
    expect(result!.userId).toBe('user-abc')
    expect(result!.customerEmail).toBe('buyer@example.com')
  })

  it('returns null userId and customerEmail when order is anonymous', async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      ...MOCK_TRACKING_ORDER,
      userId: null,
      customerEmail: null,
    })

    const result = await getStorefrontOrderTrackingData('order-123')

    expect(result).not.toBeNull()
    expect(result!.userId).toBeNull()
    expect(result!.customerEmail).toBeNull()
  })
})
