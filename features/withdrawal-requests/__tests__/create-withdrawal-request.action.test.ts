/**
 * createWithdrawalRequestAction: bot check, validation and the email, with the service mocked.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const state = {
  isBot: false,
  replayed: false,
  emailSent: true,
  serviceCalls: [] as Array<Record<string, unknown>>,
  emailCalls: 0,
  notifyCalls: 0,
  serviceError: null as Error | null,
}

mock.module('botid/server', () => ({ checkBotId: async () => ({ isBot: state.isBot }) }))
mock.module('@/features/storefront/orders/utils/client-ip-hash', () => ({ getClientIpHash: async () => 'ip-hash' }))
mock.module('@/features/withdrawal-requests/services/create-withdrawal-request.service', () => ({
  createWithdrawalRequestService: async (input: Record<string, unknown>) => {
    state.serviceCalls.push(input)
    if (state.serviceError) throw state.serviceError
    return {
      requestId: 'req-1',
      code: 'ARR-ABCDEFGH',
      isLate: false,
      replayed: state.replayed,
      storeId: 'store-1',
      storeName: 'Mi Tienda',
      storeSubdomain: 'mitienda',
      customerName: 'Ana',
      customerEmail: 'ana@mail.com',
    }
  },
}))
mock.module('@/features/withdrawal-requests/services/notify-store-of-withdrawal.service', () => ({
  notifyStoreOfWithdrawalService: async () => {
    state.notifyCalls++
  },
}))
mock.module('@/features/withdrawal-requests/services/send-withdrawal-request-email.service', () => ({
  sendWithdrawalRequestEmailService: async () => {
    state.emailCalls++
    return state.emailSent
  },
}))

const { createWithdrawalRequestAction } = await import('@/features/withdrawal-requests/actions/create-withdrawal-request.action')

const valid = { subdomain: 'mitienda', customerName: 'Ana', customerEmail: 'Ana@Mail.com' }

beforeEach(() => {
  state.isBot = false
  state.replayed = false
  state.emailSent = true
  state.serviceCalls = []
  state.emailCalls = 0
  state.notifyCalls = 0
  state.serviceError = null
})

describe('createWithdrawalRequestAction', () => {
  it('returns the code and sends the email', async () => {
    const result = await createWithdrawalRequestAction(valid)
    expect(result.hasError).toBe(false)
    expect(result.payload).toMatchObject({ code: 'ARR-ABCDEFGH', emailSent: true, storeName: 'Mi Tienda' })
    expect(state.emailCalls).toBe(1)
    expect(state.notifyCalls).toBe(1)
    expect(state.serviceCalls[0]).toMatchObject({ customerEmail: 'ana@mail.com', clientIpHash: 'ip-hash' })
  })

  it('still returns the code when the email fails', async () => {
    state.emailSent = false
    const result = await createWithdrawalRequestAction(valid)
    expect(result.hasError).toBe(false)
    expect(result.payload).toMatchObject({ code: 'ARR-ABCDEFGH', emailSent: false })
  })

  it('does not send a second email for a replayed request', async () => {
    state.replayed = true
    await createWithdrawalRequestAction(valid)
    expect(state.emailCalls).toBe(0)
  })

  it('rejects bots without touching the service', async () => {
    state.isBot = true
    const result = await createWithdrawalRequestAction(valid)
    expect(result.hasError).toBe(true)
    expect(result.message).toBe('errors.withdrawal.botDetected')
    expect(state.serviceCalls).toHaveLength(0)
    expect(state.notifyCalls).toBe(0)
  })

  it('rejects an invalid email with its translation key', async () => {
    const result = await createWithdrawalRequestAction({ ...valid, customerEmail: 'no-es-un-mail' })
    expect(result.hasError).toBe(true)
    expect(result.message).toBe('storefront.withdrawal.errors.emailInvalid')
    expect(state.serviceCalls).toHaveLength(0)
  })

  it('passes a limit error from the service through as its message', async () => {
    state.serviceError = new Error('errors.withdrawal.tooManyFromIp')
    const result = await createWithdrawalRequestAction(valid)
    expect(result.hasError).toBe(true)
    expect(result.message).toBe('errors.withdrawal.tooManyFromIp')
  })
})
