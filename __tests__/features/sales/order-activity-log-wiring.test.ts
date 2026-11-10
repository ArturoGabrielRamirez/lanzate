/**
 * Order Activity Log Wiring Tests (Task Group 1)
 *
 * Verifies that order service/action wiring points call insertActivityLog
 * with the correct action and entityType constants after successful operations.
 *
 * All external dependencies are mocked — no real DB connections required.
 */

import { Prisma } from '@prisma/client'
import { describe, it, expect, mock, beforeEach } from 'bun:test'

import type { InsertActivityLogParams } from '@/features/global/types/activity-log.types'

// ─── Mock insertActivityLog before importing anything that uses it ───────────

const mockInsertActivityLog = mock(async (_params: InsertActivityLogParams) => ({}))

mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: mockInsertActivityLog,
}))

// ─── Mock next/cache (required by createPosOrderAction) ─────────────────────

mock.module('next/cache', () => ({
  revalidatePath: mock(() => {}),
}))

// ─── Mock requireAuth ────────────────────────────────────────────────────────

mock.module('@/features/auth/utils', () => ({
  requireAuth: mock(async () => ({
    dbUser: { id: 'user-id-123' },
  })),
}))

// ─── Mock posOrderSchema validation ─────────────────────────────────────────

// The action uses what the schema returns, so the validation hands back its input
mock.module('@/features/sales/schemas/order-creation.schema', () => ({
  posOrderSchema: { validate: mock(async (input: unknown) => input) },
}))

// ─── Mock the guards of createPosOrderAction and the notification it fires ───

mock.module('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: mock(async () => ({ isOwner: true, store: { id: 'store-id-456' }, permissions: {} })),
}))

mock.module('@/features/stores/data/is-store-owner-pending-deletion.data', () => ({
  isStoreOwnerPendingDeletionData: mock(async () => false),
}))

mock.module('@/features/notifications/utils/fire-notification', () => ({
  fireNotification: mock(() => {}),
}))

// ─── Mock createPosOrderService ──────────────────────────────────────────────

const mockCreatePosOrderService = mock(async () => ({
  orderId: 'order-id-abc',
  saleNumber: 1001,
}))

mock.module('@/features/sales/services/create-pos-order.service', () => ({
  createPosOrderService: mockCreatePosOrderService,
}))

// ─── Mock cancelOrderService dependencies ────────────────────────────────────

const mockFindUnique = mock(async () => ({
  id: 'order-id-xyz',
  storeId: 'store-id-456',
  lifecycleStatus: 'OPEN',
  paymentStatus: 'UNPAID',
  items: [],
}))

// Mock prisma for cancelOrderService — transaction executes the callback inline
mock.module('@/lib/prisma', () => ({
  prisma: {
    $transaction: mock(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        // cancelOrderService locks the order first (block 3, M4)
        $executeRaw: mock(async () => 1),
        order: {
          findUnique: mockFindUnique,
          findUniqueOrThrow: mock(async () => ({ paidTotal: new Prisma.Decimal(0) })),
        },
        orderPayment: { aggregate: mock(async () => ({ _sum: { amount: null } })) },
        orderRefund: { aggregate: mock(async () => ({ _sum: { amount: null } })) },
        orderFulfillment: { findMany: mock(async () => []) },
        // Cancelling revokes released digital products (fase 5 of sales-digital-delivery-plan.md): none here
        digitalDownloadGrant: { findMany: mock(async () => []) },
      })
    ),
    order: {
      findFirst: mock(async () => ({
        id: 'order-id-xyz',
        branchId: 'branch-id-789',
        storeId: 'store-id-456',
      })),
      findUnique: mock(async () => null),
      findUniqueOrThrow: mock(async () => ({ paymentStatus: 'PAID' })),
    },
    orderFulfillment: {
      findUnique: mock(async () => null),
      findMany: mock(async () => []),
    },
    // retireOrderMpPaymentLinksService (block 2): no Mercado Pago links here
    orderPayment: { findMany: mock(async () => []) },
  },
}))

mock.module('@/features/sales/data/release-order-reservations.data', () => ({
  releaseOrderReservations: mock(async () => {}),
}))

mock.module('@/features/sales/data/cancel-order-fulfillments.data', () => ({
  cancelOrderFulfillmentsData: mock(async () => {}),
}))

mock.module('@/features/sales/data/update-order-cancelled.data', () => ({
  updateOrderCancelledData: mock(async () => ({
    id: 'order-id-xyz',
    lifecycleStatus: 'CANCELLED',
  })),
}))

mock.module('@/features/sales/data/insert-order-event.data', () => ({
  insertOrderEventData: mock(async () => {}),
}))

mock.module('@/features/sales/utils/create-order-event-data', () => ({
  createOrderEventData: mock(() => ({})),
}))

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('createPosOrderAction – activity log wiring', () => {
  beforeEach(() => {
    mockInsertActivityLog.mockClear()
  })

  it('should call insertActivityLog with ORDER_CREATED action and ORDER entity type after successful creation', async () => {
    const { createPosOrderAction } = await import(
      '@/features/sales/actions/create-pos-order.action'
    )

    await createPosOrderAction({
      storeId: 'store-id-456',
      branchId: 'branch-id-789',
      items: [{ variantId: 'v1', productId: 'p1', quantity: 1, price: 100 }],
    })

    // Allow fire-and-forget promise to settle
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mockInsertActivityLog).toHaveBeenCalledTimes(1)

    expect(mockInsertActivityLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ORDER_CREATED',
        entityType: 'ORDER',
        entityId: 'order-id-abc',
        storeId: 'store-id-456',
      })
    )
  })
})

describe('cancelOrderService – activity log wiring', () => {
  beforeEach(() => {
    mockInsertActivityLog.mockClear()
  })

  it('should call insertActivityLog with ORDER_CANCELLED action and ORDER entity type after successful cancellation', async () => {
    const { cancelOrderService } = await import(
      '@/features/sales/services/cancel-order.service'
    )

    await cancelOrderService({
      orderId: 'order-id-xyz',
      cancelledByUserId: 'user-id-123',
      stockReturnMode: 'NONE',
      reasonCode: 'customer_changed_mind',
    })

    // Allow fire-and-forget promise to settle
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mockInsertActivityLog).toHaveBeenCalledTimes(1)

    expect(mockInsertActivityLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ORDER_CANCELLED',
        entityType: 'ORDER',
        entityId: 'order-id-xyz',
      })
    )
  })

  it('should NOT call insertActivityLog when order is already cancelled', async () => {
    mockFindUnique.mockImplementationOnce(async () => ({
      id: 'order-id-xyz',
      storeId: 'store-id-456',
      lifecycleStatus: 'CANCELLED',
      paymentStatus: 'UNPAID',
      items: [],
    }))

    const { cancelOrderService } = await import(
      '@/features/sales/services/cancel-order.service'
    )

    await cancelOrderService({
      orderId: 'order-id-xyz',
      cancelledByUserId: 'user-id-123',
      stockReturnMode: 'NONE',
    })

    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mockInsertActivityLog).not.toHaveBeenCalled()
  })

  it('still cancels, and leaves no unhandled rejection, when writing the activity log fails', async () => {
    // Before, the service wrapped `void insertActivityLog()` in try/catch: the
    // async rejection arrived after the try had finished and went unhandled.
    // fireLog attaches the .catch, so the failure is only logged.
    mockInsertActivityLog.mockImplementationOnce(async () => {
      throw new Error('db down')
    })
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => unhandled.push(reason)
    process.on('unhandledRejection', onUnhandled)
    const originalConsoleError = console.error
    const consoleError = mock((..._args: unknown[]) => {})
    console.error = consoleError

    try {
      const { cancelOrderService } = await import(
        '@/features/sales/services/cancel-order.service'
      )

      const result = await cancelOrderService({
        orderId: 'order-id-xyz',
        cancelledByUserId: 'user-id-123',
        stockReturnMode: 'NONE',
        reasonCode: 'customer_changed_mind',
      })

      await new Promise((resolve) => setTimeout(resolve, 10))

      expect(result).toBeDefined()
      expect(mockInsertActivityLog).toHaveBeenCalledTimes(1)
      expect(unhandled).toEqual([])
      expect(consoleError).toHaveBeenCalledWith('[Activity Log] Failed to insert log:', expect.any(Error))
    } finally {
      process.off('unhandledRejection', onUnhandled)
      console.error = originalConsoleError
    }
  })
})
