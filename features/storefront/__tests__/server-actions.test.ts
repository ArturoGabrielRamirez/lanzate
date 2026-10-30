/**
 * Server Actions Tests (Task Group 5.1)
 *
 * Tests for guest checkout server actions using mocked Prisma and services.
 *
 * Covered:
 * 1. createGuestStorefrontOrderAction — creates order with userId = null
 * 2. getStorefrontBranchesAction — returns disabled branch on insufficient stock
 * 3. getStorefrontOrderTrackingAction — returns order data without auth
 * 4. createMpBricksPreferenceAction — returns preferenceId (not checkoutUrl)
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'

// ── Mock state (bun has no vi.hoisted; the mock factories read it when the module loads) ─

const { mockPreferenceCreate } = {
  mockPreferenceCreate: vi.fn(),
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => ({
  prisma: {
    order: { findUnique: vi.fn(), findFirst: vi.fn() },
    branch: { findMany: vi.fn() },
    branchPaymentMethod: { findMany: vi.fn() },
    orderPayment: { findFirst: vi.fn(), create: vi.fn() },
  },
}))

vi.mock('@/features/storefront/orders/services/create-storefront-order.service', () => ({
  createStorefrontOrderService: vi.fn(),
}))

vi.mock('@/features/storefront/orders/data/get-available-quantity.data', () => ({
  getAvailableQuantityData: vi.fn(),
}))

vi.mock('@/features/storefront/orders/data/find-pending-mp-order-payment.data', () => ({
  findPendingMpOrderPaymentData: vi.fn(),
}))

vi.mock('@/features/storefront/orders/data/create-mp-order-payment.data', () => ({
  createMpOrderPaymentData: vi.fn(),
}))

vi.mock('@/features/marketplace/services/resolve-seller-checkout-credentials.service', () => ({
  resolveSellerCheckoutCredentialsService: vi.fn().mockResolvedValue({ accessToken: 'seller-token', marketplaceFee: 15 }),
}))

vi.mock('@/features/marketplace/utils/get-mercadopago-config-for-token', () => ({
  getMercadoPagoConfigForToken: vi.fn().mockReturnValue({}),
}))

// Preference is used as `new Preference(config)`, so the mock must be a plain constructor function
// (not an arrow, and not a vi.fn: bun's vi.clearAllMocks also clears the implementation of a
// vi.fn, which would leave `create` undefined). mockPreferenceCreate is declared above so the
// factory can use it.
vi.mock('mercadopago', () => ({
  Preference: function (this: { create: typeof mockPreferenceCreate }) {
    this.create = mockPreferenceCreate
  },
}))


import { resolveSellerCheckoutCredentialsService } from '@/features/marketplace/services/resolve-seller-checkout-credentials.service'
import { getMercadoPagoConfigForToken } from '@/features/marketplace/utils/get-mercadopago-config-for-token'
import { createGuestStorefrontOrderAction } from '@/features/storefront/orders/actions/create-guest-storefront-order.action'
import { createMpBricksPreferenceAction } from '@/features/storefront/orders/actions/create-mp-bricks-preference.action'
import { getStorefrontBranchesAction } from '@/features/storefront/orders/actions/get-storefront-branches.action'
import { getStorefrontOrderTrackingAction } from '@/features/storefront/orders/actions/get-storefront-order-tracking.action'
import { createMpOrderPaymentData } from '@/features/storefront/orders/data/create-mp-order-payment.data'
import { findPendingMpOrderPaymentData } from '@/features/storefront/orders/data/find-pending-mp-order-payment.data'
import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

// ── Typed mocks ───────────────────────────────────────────────────────────────

const mockPrisma = prisma as unknown as {
  order: { findUnique: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> }
  branch: { findMany: ReturnType<typeof vi.fn> }
  branchPaymentMethod: { findMany: ReturnType<typeof vi.fn> }
  orderPayment: { findFirst: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> }
}

const mockCreateService = createStorefrontOrderService as ReturnType<typeof vi.fn>
const mockGetAvailableQuantity = getAvailableQuantityData as ReturnType<typeof vi.fn>
const mockFindPendingMp = findPendingMpOrderPaymentData as ReturnType<typeof vi.fn>
const mockCreateMpPayment = createMpOrderPaymentData as ReturnType<typeof vi.fn>
const mockResolveSellerCredentials = resolveSellerCheckoutCredentialsService as ReturnType<typeof vi.fn>
const mockGetMpConfigForToken = getMercadoPagoConfigForToken as ReturnType<typeof vi.fn>

// ── Fixtures ──────────────────────────────────────────────────────────────────

const VALID_GUEST_ORDER_INPUT = {
  storeId: 'store-1',
  branchId: 'branch-1',
  clientReferenceId: '550e8400-e29b-41d4-a716-446655440000',
  customerName: 'Juan Perez',
  customerEmail: 'juan@example.com',
  paymentMethodId: 'payment-method-1',
  items: [{ variantId: 'var-1', productId: 'prod-1', quantity: 2 }],
  fulfillment: { type: 'PICKUP' as const },
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('createGuestStorefrontOrderAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates order with userId = null (guest checkout)', async () => {
    mockCreateService.mockResolvedValue({
      orderId: 'order-123',
      saleNumber: 1,
      total: 100,
      createdAt: new Date().toISOString(),
      lifecycleStatus: 'OPEN',
      paymentStatus: 'UNPAID',
    })

    const result = await createGuestStorefrontOrderAction(VALID_GUEST_ORDER_INPUT)

    expect(result.hasError).toBe(false)
    expect(result.payload).toMatchObject({ orderId: 'order-123' })

    // The service must be called with null as first argument (userId)
    expect(mockCreateService).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        storeId: 'store-1',
        branchId: 'branch-1',
        customerName: 'Juan Perez',
        customerEmail: 'juan@example.com',
      })
    )
  })
})

describe('getStorefrontBranchesAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns disabled branch when a cart item exceeds available stock', async () => {
    mockPrisma.branch.findMany.mockResolvedValue([
      { id: 'branch-1', name: 'Sucursal Centro', supportsPickup: true, supportsDelivery: false },
    ])

    // Available stock is 1 but cart item needs 5 → branch should be disabled
    mockGetAvailableQuantity.mockResolvedValue(1)

    const result = await getStorefrontBranchesAction({
      storeId: 'store-1',
      cartItems: [{ variantId: 'var-1', quantity: 5 }],
    })

    expect(result.hasError).toBe(false)
    expect(result.payload).toHaveLength(1)
    expect(result.payload![0]!.disabled).toBe(true)
    expect(result.payload![0]!.disabledReason).toBeTruthy()
  })
})

describe('getStorefrontOrderTrackingAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns public order data without requiring authentication', async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'order-123',
      saleNumber: 42,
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
      // New fields added in the Buyer History & Identity spec
      userId: null,
      customerEmail: 'guest@example.com',
      branch: {
        id: 'branch-1',
        name: 'Sucursal Norte',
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
          id: 'event-1',
          type: 'CREATED',
          createdAt: new Date('2026-01-01T10:00:00Z'),
          message: null,
          from: null,
          to: null,
        },
      ],
      fulfillments: [{ type: 'PICKUP' }],
      // payments must be an array (empty) — required by the mapping code
      payments: [],
    })

    const result = await getStorefrontOrderTrackingAction({ orderId: 'order-123' })

    expect(result.hasError).toBe(false)
    expect(result.payload).toMatchObject({
      orderId: 'order-123',
      saleNumber: 42,
      lifecycleStatus: 'OPEN',
      paymentStatus: 'UNPAID',
      branchName: 'Sucursal Norte',
      currency: 'ARS',
      total: 500,
    })
    expect(result.payload!.items).toHaveLength(1)
    expect(result.payload!.events).toHaveLength(1)
    // New fields verified: anonymous order has null userId
    expect(result.payload!.userId).toBeNull()
    expect(result.payload!.customerEmail).toBe('guest@example.com')
    // No auth was required — the call succeeded with just an orderId
  })
})

describe('createMpBricksPreferenceAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns preferenceId (not checkoutUrl) for use with MP Bricks', async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      id: 'order-123',
      saleNumber: 1,
      total: { toNumber: () => 300 },
      surchargeTotal: { toNumber: () => 0 },
      currency: 'ARS',
      storeId: 'store-1',
      store: { name: 'Mi Tienda', ownerId: 'owner-1' },
    })

    // The preference is created with the seller's own MercadoPago account (split payments)
    mockResolveSellerCredentials.mockResolvedValue({ accessToken: 'seller-token', marketplaceFee: 15 })
    mockGetMpConfigForToken.mockReturnValue({})
    mockFindPendingMp.mockResolvedValue(null)
    mockPreferenceCreate.mockResolvedValue({ id: 'pref-abc-123' })
    mockCreateMpPayment.mockResolvedValue({ id: 'payment-1' })

    const result = await createMpBricksPreferenceAction({ orderId: 'order-123' })

    expect(result.hasError).toBe(false)
    expect(result.payload).toMatchObject({ preferenceId: 'pref-abc-123' })
    expect(mockResolveSellerCredentials).toHaveBeenCalledWith('store-1', 'owner-1', 300)
    // The result should NOT have checkoutUrl — Bricks uses preferenceId inline
    expect(result.payload).not.toHaveProperty('checkoutUrl')
  })
})
