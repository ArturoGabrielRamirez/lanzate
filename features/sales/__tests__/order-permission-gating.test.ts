/**
 * Regression tests for docs/inventory-cancel-refund.md, hallazgo 3:
 * neither cancelOrderAction nor createOrderRefundAction checked the dedicated
 * `can_update_orders`/`can_process_refunds` permissions — any employee with
 * store access could cancel or refund an order regardless of their profile.
 *
 * These tests exercise the REAL `requireStoreAccessForAction` / `assertActionAccess`
 * permission logic (not mocked) — only the DB-backed access-context lookup and the
 * cancel/refund services are mocked, following the convention in
 * features/storefront/__tests__/server-actions.test.ts (import the real 'use server'
 * action, mock its dependencies, call it directly).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest'

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockRequireAuth = vi.fn()
const mockGetOrderStoreIdData = vi.fn()
const mockGetStoreAccessContextByIdData = vi.fn()
const mockCancelOrderService = vi.fn()
const mockCreateOrderRefundService = vi.fn()

vi.mock('@/features/auth/utils', () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}))

vi.mock('@/features/sales/data', () => ({
  getOrderStoreIdData: (...args: unknown[]) => mockGetOrderStoreIdData(...args),
}))

// Real requireStoreAccessForAction / assertActionAccess run — only the Prisma-backed
// lookup underneath them is replaced, so the permission-gating logic itself is genuine.
vi.mock('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextByIdData: (...args: unknown[]) => mockGetStoreAccessContextByIdData(...args),
  getStoreAccessContextData: (...args: unknown[]) => mockGetStoreAccessContextByIdData(...args),
}))

vi.mock('@/features/sales/services/cancel-order.service', () => ({
  cancelOrderService: (...args: unknown[]) => mockCancelOrderService(...args),
}))

vi.mock('@/features/sales/services/create-order-refund.service', () => ({
  createOrderRefundService: (...args: unknown[]) => mockCreateOrderRefundService(...args),
}))

import { cancelOrderAction } from '@/features/sales/actions/cancel-order.action'
import { createOrderRefundAction } from '@/features/sales/actions/create-order-refund.action'

// ── Fixtures ──────────────────────────────────────────────────────────────────

const STORE_ID = 'store-001'
const ORDER_ID = 'order-001'
const mockDbUser = { id: 'user-001' }

const STORE = { id: STORE_ID, deletedAt: null, isEnabled: true } as never

function employeeContext(permissions: Record<string, boolean>) {
  return {
    store: STORE,
    isOwner: false,
    permissions: {
      can_create_orders: true,
      can_update_orders: false,
      can_create_products: false,
      can_update_products: false,
      can_manage_stock: false,
      can_process_refunds: false,
      can_view_reports: false,
      can_manage_employees: false,
      can_manage_branches: false,
      can_manage_store: false,
      can_manage_promotions: false,
      ...permissions,
    },
  }
}

const OWNER_CONTEXT = { store: STORE, isOwner: true, permissions: null }

beforeEach(() => {
  vi.clearAllMocks()
  mockRequireAuth.mockResolvedValue({ dbUser: mockDbUser })
  mockGetOrderStoreIdData.mockResolvedValue(STORE_ID)
  mockCancelOrderService.mockResolvedValue({ id: ORDER_ID })
  mockCreateOrderRefundService.mockResolvedValue({
    order: { id: ORDER_ID },
    refund: { id: 'refund-001' },
  })
})

describe('cancelOrderAction — permission gating (can_update_orders)', () => {
  it('rejects an employee without can_update_orders — EMPLOYEE role default is true, so this covers a role that was edited down', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(
      employeeContext({ can_update_orders: false })
    )

    const response = await cancelOrderAction({ orderId: ORDER_ID, stockReturnMode: 'NONE' })

    expect(response.hasError).toBe(true)
    expect(mockCancelOrderService).not.toHaveBeenCalled()
  })

  it('allows an employee with can_update_orders (EMPLOYEE role default)', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(
      employeeContext({ can_update_orders: true })
    )

    const response = await cancelOrderAction({ orderId: ORDER_ID, stockReturnMode: 'NONE' })

    expect(response.hasError).toBe(false)
    expect(mockCancelOrderService).toHaveBeenCalledTimes(1)
  })

  it('always allows the store owner, regardless of permissions', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(OWNER_CONTEXT)

    const response = await cancelOrderAction({ orderId: ORDER_ID, stockReturnMode: 'NONE' })

    expect(response.hasError).toBe(false)
    expect(mockCancelOrderService).toHaveBeenCalledTimes(1)
  })
})

describe('createOrderRefundAction — permission gating (can_process_refunds)', () => {
  it('rejects an employee without can_process_refunds — EMPLOYEE role default is false, the exact case this hallazgo found unprotected', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(
      employeeContext({ can_process_refunds: false })
    )

    const response = await createOrderRefundAction({ orderId: ORDER_ID, amount: 10 })

    expect(response.hasError).toBe(true)
    expect(mockCreateOrderRefundService).not.toHaveBeenCalled()
  })

  it('allows an employee explicitly granted can_process_refunds', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(
      employeeContext({ can_process_refunds: true })
    )

    const response = await createOrderRefundAction({ orderId: ORDER_ID, amount: 10 })

    expect(response.hasError).toBe(false)
    expect(mockCreateOrderRefundService).toHaveBeenCalledTimes(1)
  })

  it('always allows the store owner, regardless of permissions', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(OWNER_CONTEXT)

    const response = await createOrderRefundAction({ orderId: ORDER_ID, amount: 10 })

    expect(response.hasError).toBe(false)
    expect(mockCreateOrderRefundService).toHaveBeenCalledTimes(1)
  })

  // sales-full-audit-2026-10-28.md, M20: a hand-built request could tie the
  // refund to a payment of another order or store
  it('does not pass a payment id on to the service', async () => {
    mockGetStoreAccessContextByIdData.mockResolvedValue(OWNER_CONTEXT)

    const input = { orderId: ORDER_ID, amount: 10, orderPaymentId: 'payment-of-another-store' }
    await createOrderRefundAction(input as Parameters<typeof createOrderRefundAction>[0])

    expect(mockCreateOrderRefundService.mock.calls[0][0]).not.toHaveProperty('orderPaymentId')
  })
})
