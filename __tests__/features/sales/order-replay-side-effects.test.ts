/**
 * Order replay side effects — Unit Tests (audit M30)
 *
 * When the service returns a sale that already existed (`replayed`: same
 * clientReferenceId sent again), the actions must not repeat what follows a new
 * sale:
 * - POS: alias snapshot, activity log and the ORDER_RECEIVED notification;
 * - storefront (logged-in and guest): the ORDER_RECEIVED notification and the buyer's confirmation email.
 *
 * All dependencies are mocked — no DB.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

// ─── Mocks ───────────────────────────────────────────────────────────────────

const mockFireNotification = mock((_params: unknown) => {})
mock.module('@/features/notifications/utils/fire-notification', () => ({
  fireNotification: mockFireNotification,
  fireNotificationTo: mock(() => {}),
}))

const mockSendOrderConfirmation = mock(async (_orderId: string) => true)
mock.module('@/features/storefront/orders/services/send-order-confirmation-email.service', () => ({
  sendOrderConfirmationEmailService: mockSendOrderConfirmation,
}))

const mockInsertActivityLog = mock(async (_params: unknown) => ({}))
mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: mockInsertActivityLog,
}))

const mockSnapshot = mock(async (_orderId: string) => {})
mock.module('@/features/sales/data/snapshot-payment-alias.data', () => ({
  snapshotPaymentAliasData: mockSnapshot,
}))

mock.module('next/cache', () => ({ revalidatePath: mock(() => {}) }))

mock.module('@/features/auth/utils', () => ({
  requireAuth: mock(async () => ({ dbUser: { id: 'user-1' } })),
}))

// The storefront actions read the session with getAuthUser: the logged-in test signs in, the guest one does not
let signedIn = false
mock.module('@/features/auth/utils/getAuthUser', () => ({
  getAuthUser: mock(async () => (signedIn ? { id: 'auth-1' } : null)),
}))
mock.module('@/features/auth/data/getUserBySupabaseId.data', () => ({
  getUserBySupabaseId: mock(async () => ({ id: 'user-1' })),
}))

mock.module('@/features/stores/services/require-store-access.service', () => ({
  // The POS action reads the returned context to build the cash actor (cajas §4.9)
  requireStoreAccessForAction: mock(async () => ({ store: {}, isOwner: true, permissions: null })),
}))

mock.module('@/features/stores/data/is-store-owner-pending-deletion.data', () => ({
  isStoreOwnerPendingDeletionData: mock(async () => false),
}))

mock.module('@/features/storefront/orders/utils/client-ip-hash', () => ({
  getClientIpHash: mock(async () => 'ip-hash'),
}))

mock.module('botid/server', () => ({
  checkBotId: mock(async () => ({ isBot: false })),
}))

const baseResult = {
  orderId: 'order-1',
  saleNumber: 7,
  total: 100,
  createdAt: '2026-10-31T00:00:00.000Z',
  lifecycleStatus: 'COMPLETED',
  paymentStatus: 'PAID',
}

let replayed = false

mock.module('@/features/sales/services/create-pos-order.service', () => ({
  createPosOrderService: mock(async () => ({ ...baseResult, itemCount: 1, replayed })),
}))

mock.module('@/features/storefront/orders/services/create-storefront-order.service', () => ({
  createStorefrontOrderService: mock(async () => ({ ...baseResult, lifecycleStatus: 'OPEN', paymentStatus: 'UNPAID', replayed })),
}))

const clientReferenceId = '5b8f0c1e-2d3a-4c5b-8e6f-7a8b9c0d1e2f'

const posInput = {
  storeId: 'store-1',
  branchId: 'branch-1',
  items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1, price: 100 }],
  payments: [{ method: 'TRANSFER' as const, amount: 100 }],
  clientReferenceId,
}

const storefrontInput = {
  storeId: 'store-1',
  branchId: 'branch-1',
  items: [{ productId: 'product-1', variantId: 'variant-1', quantity: 1 }],
  fulfillment: { type: 'PICKUP' as const },
  customerName: 'Ana',
  customerEmail: 'ana@example.com',
  clientReferenceId,
  paymentMethodId: 'method-1',
}

/** Lets fire-and-forget promises (fireLog) settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  mockFireNotification.mockClear()
  mockSendOrderConfirmation.mockClear()
  signedIn = false
  mockInsertActivityLog.mockClear()
  mockSnapshot.mockClear()
})

describe('createPosOrderAction (M30)', () => {
  it('a new sale snapshots the alias, logs it and notifies the store', async () => {
    replayed = false
    const { createPosOrderAction } = await import('@/features/sales/actions/create-pos-order.action')
    const response = await createPosOrderAction(posInput)
    await settle()

    expect(response.hasError).toBe(false)
    expect(mockSnapshot).toHaveBeenCalledWith('order-1')
    expect(mockInsertActivityLog).toHaveBeenCalledTimes(1)
    expect(mockFireNotification).toHaveBeenCalledTimes(1)
  })

  it('a replay returns the sale without repeating any of that', async () => {
    replayed = true
    const { createPosOrderAction } = await import('@/features/sales/actions/create-pos-order.action')
    const response = await createPosOrderAction(posInput)
    await settle()

    expect(response.hasError).toBe(false)
    expect(response.payload?.orderId).toBe('order-1')
    expect(mockSnapshot).not.toHaveBeenCalled()
    expect(mockInsertActivityLog).not.toHaveBeenCalled()
    expect(mockFireNotification).not.toHaveBeenCalled()
  })
})

describe('storefront order actions (M30)', () => {
  it('logged-in: notifies a new order, not a replay', async () => {
    const { createStorefrontOrderAction } = await import('@/features/storefront/orders/actions/create-storefront-order.action')

    signedIn = true
    replayed = false
    expect((await createStorefrontOrderAction(storefrontInput)).hasError).toBe(false)
    expect(mockFireNotification).toHaveBeenCalledTimes(1)
    expect(mockSendOrderConfirmation).toHaveBeenCalledTimes(1)

    replayed = true
    expect((await createStorefrontOrderAction(storefrontInput)).hasError).toBe(false)
    expect(mockFireNotification).toHaveBeenCalledTimes(1)
    expect(mockSendOrderConfirmation).toHaveBeenCalledTimes(1)
  })

  it('guest: notifies a new order, not a replay', async () => {
    const { createGuestStorefrontOrderAction } = await import(
      '@/features/storefront/orders/actions/create-guest-storefront-order.action'
    )

    replayed = false
    expect((await createGuestStorefrontOrderAction(storefrontInput)).hasError).toBe(false)
    expect(mockFireNotification).toHaveBeenCalledTimes(1)
    expect(mockSendOrderConfirmation).toHaveBeenCalledTimes(1)

    replayed = true
    expect((await createGuestStorefrontOrderAction(storefrontInput)).hasError).toBe(false)
    expect(mockFireNotification).toHaveBeenCalledTimes(1)
    expect(mockSendOrderConfirmation).toHaveBeenCalledTimes(1)
  })
})
