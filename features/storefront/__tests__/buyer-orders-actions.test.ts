/**
 * Buyer Orders & Claim Actions Tests — Task Group 2.1
 *
 * Tests for new server actions added in the Buyer History & Identity spec.
 * Uses mocked Prisma and auth utilities — no live database or auth required.
 *
 * Tests:
 *   1. getBuyerOrdersAction calls data function with the session's user, storeId, page
 *   2. claimAnonymousOrdersAction returns error when unauthenticated
 *   3. claimAnonymousOrdersAction updates matching anonymous orders to the current userId
 */

import { describe, expect, it, vi, beforeEach } from 'vitest'

// ── Mock state (bun has no vi.hoisted; the mock factories read it when the module loads) ────────────────────────────────────────────────────────

const { mockRequireAuth, mockUpdateMany } = {
  mockRequireAuth: vi.fn(),
  mockUpdateMany: vi.fn(),
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => ({
  prisma: {
    order: {
      updateMany: mockUpdateMany,
      count: vi.fn().mockResolvedValue(0),
    },
  },
}))

vi.mock('@/features/auth/utils', () => ({
  requireAuth: mockRequireAuth,
}))

vi.mock('@/features/auth/utils/require-auth', () => ({
  requireAuth: mockRequireAuth,
}))

vi.mock('@/features/storefront/orders/data/get-buyer-orders.data', () => ({
  getBuyerOrdersData: vi.fn(),
}))

vi.mock('@/features/global/services/email.service', () => ({
  sendEmail: vi.fn().mockResolvedValue({}),
}))

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}))

import { claimAnonymousOrdersAction } from '@/features/auth/actions/claim-anonymous-orders.action'
import { getBuyerOrdersAction } from '@/features/storefront/orders/actions/get-buyer-orders.action'
import { getBuyerOrdersData } from '@/features/storefront/orders/data/get-buyer-orders.data'

// ── Typed mocks ───────────────────────────────────────────────────────────────

const mockGetBuyerOrdersData = getBuyerOrdersData as ReturnType<typeof vi.fn>

// ── Fixtures ──────────────────────────────────────────────────────────────────

const MOCK_BUYER_ORDERS_RESULT = {
  orders: [
    {
      id: 'order-1',
      saleNumber: 1,
      createdAt: '2026-01-01T10:00:00.000Z',
      total: 250,
      currency: 'ARS',
      lifecycleStatus: 'OPEN',
      branch: { phone: '1155551234', name: 'Sucursal Norte' },
    },
  ],
  total: 1,
}

const MOCK_AUTH_USER = {
  id: 'supabase-user-id',
  email: 'buyer@example.com',
}

const MOCK_DB_USER = {
  id: 'db-user-id',
  email: 'buyer@example.com',
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getBuyerOrdersAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("calls data function with the session's user, storeId, and page", async () => {
    mockRequireAuth.mockResolvedValue({ authUser: MOCK_AUTH_USER, dbUser: { id: 'user-123' } })
    mockGetBuyerOrdersData.mockResolvedValue(MOCK_BUYER_ORDERS_RESULT)

    const result = await getBuyerOrdersAction({
      storeId: 'store-456',
      page: 2,
    })

    expect(result.hasError).toBe(false)
    expect(mockGetBuyerOrdersData).toHaveBeenCalledWith('user-123', 'store-456', 2)
    expect(result.payload).toEqual(MOCK_BUYER_ORDERS_RESULT)
  })

  it('defaults page to 1 when not provided', async () => {
    mockRequireAuth.mockResolvedValue({ authUser: MOCK_AUTH_USER, dbUser: { id: 'user-123' } })
    mockGetBuyerOrdersData.mockResolvedValue(MOCK_BUYER_ORDERS_RESULT)

    await getBuyerOrdersAction({ storeId: 'store-456' })

    expect(mockGetBuyerOrdersData).toHaveBeenCalledWith('user-123', 'store-456', 1)
  })
})

describe('claimAnonymousOrdersAction', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns an error response when the user is not authenticated', async () => {
    mockRequireAuth.mockRejectedValue(new Error('Not authenticated'))

    const result = await claimAnonymousOrdersAction()

    expect(result.hasError).toBe(true)
    expect(result.payload).toBeNull()
  })

  it('calls updateMany to claim all matching anonymous orders for the authenticated user', async () => {
    mockRequireAuth.mockResolvedValue({
      authUser: MOCK_AUTH_USER,
      dbUser: MOCK_DB_USER,
    })
    mockUpdateMany.mockResolvedValue({ count: 3 })

    await claimAnonymousOrdersAction()

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { userId: null, customerEmail: MOCK_AUTH_USER.email },
      data: { userId: MOCK_DB_USER.id },
    })
  })
})
