/**
 * Where a notification leads, and how the new-order message tells online from in-person.
 */

import { describe, expect, it } from 'bun:test'

import { formatNotificationMessage } from '@/features/notifications/utils/format-notification-message'
import { getNotificationHref } from '@/features/notifications/utils/get-notification-href'

describe('getNotificationHref', () => {
  it('leads an order notification to the order', () => {
    expect(getNotificationHref('ORDER_RECEIVED', { storeSubdomain: 'mitienda', orderId: 'order-1' })).toBe('/stores/mitienda/orders/order-1')
    expect(getNotificationHref('ORDER_PAID', { storeSubdomain: 'mitienda', orderId: 'order-1' })).toBe('/stores/mitienda/orders/order-1')
  })

  it('leads a withdrawal request to its detail', () => {
    expect(getNotificationHref('WITHDRAWAL_REQUESTED', { storeSubdomain: 'mitienda', requestId: 'req-1' })).toBe(
      '/stores/mitienda/orders/withdrawals/req-1',
    )
  })

  it('has no link for an older notification without the subdomain', () => {
    expect(getNotificationHref('ORDER_RECEIVED', { orderId: 'order-1' })).toBeNull()
  })

  it('has no link when the id is missing or the type has no screen', () => {
    expect(getNotificationHref('ORDER_RECEIVED', { storeSubdomain: 'mitienda' })).toBeNull()
    expect(getNotificationHref('PLAN_CHANGED', { storeSubdomain: 'mitienda', orderId: 'order-1' })).toBeNull()
  })
})

describe('formatNotificationMessage for a new order', () => {
  const t = ((key: string) => key) as unknown as Parameters<typeof formatNotificationMessage>[2]

  it('says online for a storefront or guest order', () => {
    expect(formatNotificationMessage('ORDER_RECEIVED', { channel: 'STOREFRONT' }, t)).toBe('ORDER_RECEIVED_ONLINE')
    expect(formatNotificationMessage('ORDER_RECEIVED', { channel: 'GUEST' }, t)).toBe('ORDER_RECEIVED_ONLINE')
  })

  it('keeps the plain message for an in-person sale or an old payload', () => {
    expect(formatNotificationMessage('ORDER_RECEIVED', { channel: 'POS' }, t)).toBe('ORDER_RECEIVED')
    expect(formatNotificationMessage('ORDER_RECEIVED', {}, t)).toBe('ORDER_RECEIVED')
  })
})
