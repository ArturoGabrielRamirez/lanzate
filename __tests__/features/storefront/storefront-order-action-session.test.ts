/**
 * The checkout's two order actions read the session at confirm time
 * (sales-bajo-checkout-session-expired.md)
 *
 * - Signed-in action, session closed since the page opened: answers
 *   SESSION_EXPIRED before validating or creating anything, so the checkout
 *   can offer to continue as a guest with the same clientReferenceId.
 * - Guest action, buyer signed in since (another tab): the order goes to that
 *   account. If the session can't be read, it stays a guest order.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

let sessionUser: { id: string } | null = null
let sessionThrows = false
const serviceCalls: unknown[][] = []
const notifications: Record<string, unknown>[] = []
let serviceError: Error | null = null

mock.module('@/features/auth/utils/getAuthUser', () => ({
  getAuthUser: async () => {
    if (sessionThrows) throw new Error('auth unavailable')
    return sessionUser ? { id: `supabase-${sessionUser.id}` } : null
  },
}))

mock.module('@/features/auth/data/getUserBySupabaseId.data', () => ({
  getUserBySupabaseId: async (supabaseId: string) => ({ id: supabaseId.replace('supabase-', '') }),
}))

mock.module('@/features/storefront/orders/services/create-storefront-order.service', () => ({
  createStorefrontOrderService: async (...args: unknown[]) => {
    serviceCalls.push(args)
    if (serviceError) throw serviceError
    return {
      orderId: 'order-1',
      saleNumber: 7,
      total: 100,
      createdAt: new Date().toISOString(),
      lifecycleStatus: 'OPEN',
      paymentStatus: 'UNPAID',
      replayed: false,
    }
  },
}))

mock.module('botid/server', () => ({ checkBotId: async () => ({ isBot: false }) }))
mock.module('@/features/storefront/orders/utils/client-ip-hash', () => ({ getClientIpHash: async () => null }))
mock.module('@/features/notifications/utils/fire-notification', () => ({
  fireNotification: (params: Record<string, unknown>) => {
    notifications.push(params)
  },
}))

import { createGuestStorefrontOrderAction } from '@/features/storefront/orders/actions/create-guest-storefront-order.action'
import { createStorefrontOrderAction } from '@/features/storefront/orders/actions/create-storefront-order.action'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'

const ORDER_INPUT: CreateStorefrontOrderInput = {
  storeId: 'store-1',
  branchId: 'branch-1',
  items: [{ variantId: 'var-1', productId: 'prod-1', quantity: 1 }],
  fulfillment: { type: 'PICKUP' },
  customerName: 'Ana Pérez',
  customerEmail: 'ana@example.com',
  clientReferenceId: '550e8400-e29b-41d4-a716-446655440000',
  paymentMethodId: 'pm-1',
}

beforeEach(() => {
  sessionUser = null
  sessionThrows = false
  serviceError = null
  serviceCalls.length = 0
  notifications.length = 0
})

describe('createStorefrontOrderAction (signed in)', () => {
  it('without a session answers SESSION_EXPIRED and creates nothing', async () => {
    const result = await createStorefrontOrderAction(ORDER_INPUT)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(GUEST_ORDER_ERROR_MESSAGES.SESSION_EXPIRED)
    expect(serviceCalls).toHaveLength(0)
    expect(notifications).toHaveLength(0)
  })

  it("with a session creates the order for the session's user", async () => {
    sessionUser = { id: 'user-1' }

    const result = await createStorefrontOrderAction(ORDER_INPUT)

    expect(result.hasError).toBe(false)
    expect(serviceCalls).toHaveLength(1)
    expect(serviceCalls[0][0]).toBe('user-1')
    expect(serviceCalls[0][1]).toMatchObject({ clientReferenceId: ORDER_INPUT.clientReferenceId })
  })
})

describe('createGuestStorefrontOrderAction', () => {
  it('without a session creates a guest order and notifies as GUEST', async () => {
    const result = await createGuestStorefrontOrderAction(ORDER_INPUT)

    expect(result.hasError).toBe(false)
    expect(serviceCalls[0][0]).toBeNull()
    expect(notifications).toHaveLength(1)
    expect((notifications[0].payload as { channel: string }).channel).toBe('GUEST')
    expect(notifications[0].excludeUserId).toBeUndefined()
  })

  it('a buyer who signed in since gets the order on their account', async () => {
    sessionUser = { id: 'user-2' }

    const result = await createGuestStorefrontOrderAction(ORDER_INPUT)

    expect(result.hasError).toBe(false)
    expect(serviceCalls[0][0]).toBe('user-2')
    expect((notifications[0].payload as { channel: string }).channel).toBe('STOREFRONT')
    expect(notifications[0].excludeUserId).toBe('user-2')
  })

  it('if the session cannot be read, it stays a guest order', async () => {
    sessionThrows = true

    const result = await createGuestStorefrontOrderAction(ORDER_INPUT)

    expect(result.hasError).toBe(false)
    expect(serviceCalls[0][0]).toBeNull()
  })

  it('passes GUEST_CHECKOUT_DISABLED through (the checkout shows the sign-in notice)', async () => {
    serviceError = new Error(GUEST_ORDER_ERROR_MESSAGES.GUEST_CHECKOUT_DISABLED)

    const result = await createGuestStorefrontOrderAction(ORDER_INPUT)

    expect(result.hasError).toBe(true)
    expect(result.message).toBe(GUEST_ORDER_ERROR_MESSAGES.GUEST_CHECKOUT_DISABLED)
    expect(notifications).toHaveLength(0)
  })
})
