/**
 * Smoke test for the ORDER_RECEIVED notification hook added to
 * createPosOrderAction: after a successful POS sale, a Notification row
 * should be created for the store owner and employees with
 * can_update_orders — excluding the employee who made the sale.
 *
 * Follows the convention in order-permission-gating.test.ts (import the
 * real 'use server' action, mock its direct dependencies). The
 * notification chain itself (fireNotification → resolveNotificationRecipientsData
 * → createNotificationEntriesData) is NOT mocked — only the underlying
 * prisma calls are, via @/features/core — so this exercises the real
 * fan-out/exclusion logic end to end.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

const mockRequireAuth = vi.fn()
const mockRequireStoreAccessForAction = vi.fn()
const mockIsStoreOwnerPendingDeletionData = vi.fn()
const mockCreatePosOrderService = vi.fn()
const mockInsertActivityLog = vi.fn()
const mockStoreFindUnique = vi.fn()
const mockStoreEmployeeFindMany = vi.fn()
const mockNotificationCreateMany = vi.fn()
const mockPosOrderValidate = vi.fn()

vi.mock('@/features/auth/utils', () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}))

vi.mock('@/features/stores/services/require-store-access.service', () => ({
  requireStoreAccessForAction: (...args: unknown[]) => mockRequireStoreAccessForAction(...args),
}))

vi.mock('@/features/stores/data/is-store-owner-pending-deletion.data', () => ({
  isStoreOwnerPendingDeletionData: (...args: unknown[]) => mockIsStoreOwnerPendingDeletionData(...args),
}))

vi.mock('@/features/sales/schemas/order-creation.schema', () => ({
  posOrderSchema: { validate: (...args: unknown[]) => mockPosOrderValidate(...args) },
}))

vi.mock('@/features/sales/services/create-pos-order.service', () => ({
  createPosOrderService: (...args: unknown[]) => mockCreatePosOrderService(...args),
}))

vi.mock('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: (...args: unknown[]) => mockInsertActivityLog(...args),
}))

// Real fireNotification / resolveNotificationRecipientsData / createNotificationEntriesData
// run — only the Prisma client underneath them is replaced.
vi.mock('@/features/core', () => ({
  prisma: {
    store: { findUnique: (...args: unknown[]) => mockStoreFindUnique(...args) },
    storeEmployee: { findMany: (...args: unknown[]) => mockStoreEmployeeFindMany(...args) },
    notification: { createMany: (...args: unknown[]) => mockNotificationCreateMany(...args) },
  },
}))

import { createPosOrderAction } from '@/features/sales/actions/create-pos-order.action'

const STORE_ID = 'store-001'
const OWNER_ID = 'owner-001'
const ACTOR_EMPLOYEE_ID = 'employee-seller-001'
const OTHER_EMPLOYEE_ID = 'employee-manager-001'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  vi.clearAllMocks()
  // The action uses what the schema returns, so the validation hands back its input
  // (set here, not in the factory: bun's vi.clearAllMocks also clears implementations)
  mockPosOrderValidate.mockImplementation(async (input: unknown) => input)
  mockRequireAuth.mockResolvedValue({ dbUser: { id: ACTOR_EMPLOYEE_ID } })
  mockRequireStoreAccessForAction.mockResolvedValue({ store: { id: STORE_ID }, isOwner: false, permissions: {} })
  mockIsStoreOwnerPendingDeletionData.mockResolvedValue(false)
  mockCreatePosOrderService.mockResolvedValue({
    orderId: 'order-001',
    saleNumber: 42,
    total: 1500,
    itemCount: 2,
    createdAt: new Date().toISOString(),
    lifecycleStatus: 'COMPLETED',
    paymentStatus: 'PAID',
  })
  mockInsertActivityLog.mockResolvedValue(undefined)
  mockStoreFindUnique.mockResolvedValue({ ownerId: OWNER_ID, name: 'Mi Tienda' })
  // Both the actor and another employee have can_update_orders.
  mockStoreEmployeeFindMany.mockResolvedValue([{ userId: ACTOR_EMPLOYEE_ID }, { userId: OTHER_EMPLOYEE_ID }])
  mockNotificationCreateMany.mockResolvedValue({ count: 0 })
})

describe('createPosOrderAction — ORDER_RECEIVED notification', () => {
  it('notifies the owner and other employees, excluding the seller, after a successful sale', async () => {
    const result = await createPosOrderAction({
      storeId: STORE_ID,
      branchId: 'branch-001',
    } as never)

    expect(result.hasError).toBe(false)

    await flush()

    expect(mockNotificationCreateMany).toHaveBeenCalledTimes(1)
    const [{ data }] = mockNotificationCreateMany.mock.calls[0]
    const recipientIds = data.map((row: { userId: string }) => row.userId)

    expect(recipientIds.sort()).toEqual([OWNER_ID, OTHER_EMPLOYEE_ID].sort())
    expect(recipientIds).not.toContain(ACTOR_EMPLOYEE_ID)

    for (const row of data) {
      expect(row.type).toBe('ORDER_RECEIVED')
      expect(row.storeId).toBe(STORE_ID)
      expect(row.payload).toMatchObject({
        storeId: STORE_ID,
        storeName: 'Mi Tienda',
        orderId: 'order-001',
        orderNumber: '42',
        channel: 'POS',
        total: 1500,
      })
    }
  })
})
