/**
 * notifyStoreOfWithdrawalService: who gets told and when, with the alert, the email and the owner lookup mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const state = {
  ownerEmail: 'dueno@tienda.com' as string | null,
  sendError: null as Error | null,
  notifications: [] as Array<Record<string, unknown>>,
  emails: [] as Array<Record<string, unknown>>,
}

mock.module('@/features/notifications/utils/fire-notification', () => ({
  fireNotification: (params: Record<string, unknown>) => state.notifications.push(params),
}))
mock.module('@/features/global/services/email.service', () => ({
  sendEmail: async (params: Record<string, unknown>) => {
    if (state.sendError) throw state.sendError
    state.emails.push(params)
  },
}))
mock.module('@/features/withdrawal-requests/data/find-store-owner-email.data', () => ({
  findStoreOwnerEmailData: async () => state.ownerEmail,
}))

const { notifyStoreOfWithdrawalService } = await import('@/features/withdrawal-requests/services/notify-store-of-withdrawal.service')

const request = {
  requestId: 'req-1',
  code: 'ARR-ABCDEFGH',
  isLate: false,
  replayed: false,
  verified: true,
  orderNumber: 12,
  storeId: 'store-1',
  storeName: 'Mi Tienda',
  storeSubdomain: 'mitienda',
  customerName: 'Ana',
  customerEmail: 'ana@mail.com',
}

beforeEach(() => {
  state.ownerEmail = 'dueno@tienda.com'
  state.sendError = null
  state.notifications = []
  state.emails = []
})

describe('notifyStoreOfWithdrawalService', () => {
  it('notifies the store and emails the owner when the request is verified', async () => {
    await notifyStoreOfWithdrawalService(request)
    expect(state.notifications).toHaveLength(1)
    expect(state.notifications[0]).toMatchObject({
      storeId: 'store-1',
      type: 'WITHDRAWAL_REQUESTED',
      permission: 'can_update_orders',
      payload: { code: 'ARR-ABCDEFGH', orderNumber: '0012' },
    })
    expect(state.emails).toHaveLength(1)
    expect(state.emails[0]).toMatchObject({ to: 'dueno@tienda.com' })
  })

  it('stays silent when the request is not verified', async () => {
    await notifyStoreOfWithdrawalService({ ...request, verified: false })
    expect(state.notifications).toHaveLength(0)
    expect(state.emails).toHaveLength(0)
  })

  it('stays silent for a repeated request', async () => {
    await notifyStoreOfWithdrawalService({ ...request, replayed: true })
    expect(state.notifications).toHaveLength(0)
    expect(state.emails).toHaveLength(0)
  })

  it('does not email when the store has no owner email, but still notifies', async () => {
    state.ownerEmail = null
    await notifyStoreOfWithdrawalService(request)
    expect(state.notifications).toHaveLength(1)
    expect(state.emails).toHaveLength(0)
  })

  it('never throws when the email fails', async () => {
    state.sendError = new Error('Resend down')
    await expect(notifyStoreOfWithdrawalService(request)).resolves.toBeUndefined()
    expect(state.notifications).toHaveLength(1)
  })
})
