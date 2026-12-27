/**
 * createWithdrawalRequestService with the data layer mocked: never touches a database.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

const state = {
  store: { id: 'store-1', name: 'Mi Tienda', subdomain: 'mitienda' } as { id: string; name: string; subdomain: string } | null,
  byIp: 0,
  byEmail: 0,
  order: null as { id: string; saleNumber?: number; customerEmail?: string | null; paymentStatus?: string; referenceDate: Date } | null,
  emailOrder: null as { id: string; saleNumber?: number; customerEmail?: string | null; paymentStatus?: string; referenceDate: Date } | null,
  emailSearches: [] as Array<{ email: string; since: Date }>,
  open: null as { id: string; code: string; isLate: boolean } | null,
  collisions: 0,
  created: [] as Array<Record<string, unknown>>,
}

mock.module('@/features/withdrawal-requests/data/find-withdrawal-store.data', () => ({
  findWithdrawalStoreData: async () => state.store,
}))
mock.module('@/features/withdrawal-requests/data/count-recent-withdrawal-requests.data', () => ({
  countWithdrawalRequestsByIpData: async () => state.byIp,
  countWithdrawalRequestsByEmailData: async () => state.byEmail,
}))
mock.module('@/features/withdrawal-requests/data/find-order-for-withdrawal.data', () => ({
  findOrderForWithdrawalData: async () => state.order,
}))
mock.module('@/features/withdrawal-requests/data/find-online-order-by-email-for-withdrawal.data', () => ({
  findOnlineOrderByEmailForWithdrawalData: async (_storeId: string, email: string, since: Date) => {
    state.emailSearches.push({ email, since })
    return state.emailOrder
  },
}))
mock.module('@/features/withdrawal-requests/data/find-open-withdrawal-for-order.data', () => ({
  findOpenWithdrawalForOrderData: async () => state.open,
}))
mock.module('@/features/withdrawal-requests/data/create-withdrawal-request.data', () => ({
  createWithdrawalRequestData: async (input: Record<string, unknown>) => {
    if (state.collisions > 0) {
      state.collisions--
      return null
    }
    state.created.push(input)
    return { id: `req-${state.created.length}` }
  },
}))

const { createWithdrawalRequestService } = await import('@/features/withdrawal-requests/services/create-withdrawal-request.service')

const NOW = new Date('2026-11-25T12:00:00.000Z')
const baseInput = { subdomain: 'mitienda', customerName: ' Ana ', customerEmail: 'ANA@Mail.com', clientIpHash: 'hash-1' }

beforeEach(() => {
  state.store = { id: 'store-1', name: 'Mi Tienda', subdomain: 'mitienda' }
  state.byIp = 0
  state.byEmail = 0
  state.order = null
  state.emailOrder = null
  state.emailSearches = []
  state.open = null
  state.collisions = 0
  state.created = []
})

describe('createWithdrawalRequestService', () => {
  it('creates a request with a code and a lowercase email', async () => {
    const result = await createWithdrawalRequestService(baseInput, NOW)
    expect(result.code.startsWith('ARR-')).toBe(true)
    expect(result.customerEmail).toBe('ana@mail.com')
    expect(result.customerName).toBe('Ana')
    expect(result.replayed).toBe(false)
    expect(state.created).toHaveLength(1)
  })

  it('fails when the store does not exist', async () => {
    state.store = null
    await expect(createWithdrawalRequestService(baseInput, NOW)).rejects.toThrow('errors.withdrawal.storeNotFound')
  })

  it('stops at the per-IP limit', async () => {
    state.byIp = 5
    await expect(createWithdrawalRequestService(baseInput, NOW)).rejects.toThrow('errors.withdrawal.tooManyFromIp')
    expect(state.created).toHaveLength(0)
  })

  it('stops at the per-email limit', async () => {
    state.byEmail = 3
    await expect(createWithdrawalRequestService(baseInput, NOW)).rejects.toThrow('errors.withdrawal.tooManyFromEmail')
  })

  it('skips the IP limit when there is no IP hash', async () => {
    state.byIp = 99
    const result = await createWithdrawalRequestService({ ...baseInput, clientIpHash: null }, NOW)
    expect(result.code).toBeTruthy()
  })

  it('links an order of the store and flags it late after 10 days', async () => {
    state.order = { id: 'order-1', referenceDate: new Date('2026-11-01T00:00:00.000Z') }
    const result = await createWithdrawalRequestService({ ...baseInput, orderReference: '#42' }, NOW)
    expect(result.isLate).toBe(true)
    expect(state.created[0]).toMatchObject({ orderId: 'order-1', isLate: true })
  })

  it('registers the request even when the order is not found', async () => {
    const result = await createWithdrawalRequestService({ ...baseInput, orderReference: '999' }, NOW)
    expect(result.isLate).toBe(false)
    expect(state.created[0]).toMatchObject({ orderId: null, orderReference: '999' })
  })

  it('gives the same code back to the same buyer with an open request for the order', async () => {
    state.order = { id: 'order-1', referenceDate: NOW }
    state.open = { id: 'req-old', code: 'ARR-ABCDEFGH', isLate: false }
    const result = await createWithdrawalRequestService({ ...baseInput, orderReference: '42' }, NOW)
    expect(result).toMatchObject({ code: 'ARR-ABCDEFGH', requestId: 'req-old', replayed: true })
    expect(state.created).toHaveLength(0)
  })

  it('retries when the generated code already exists', async () => {
    state.collisions = 2
    const result = await createWithdrawalRequestService(baseInput, NOW)
    expect(result.code).toBeTruthy()
    expect(state.created).toHaveLength(1)
  })

  it('gives up after too many collisions', async () => {
    state.collisions = 99
    await expect(createWithdrawalRequestService(baseInput, NOW)).rejects.toThrow('errors.withdrawal.codeGenerationFailed')
  })

  it('links the only online order of the buyer by email when no number is given', async () => {
    state.emailOrder = { id: 'order-9', referenceDate: new Date('2026-11-20T00:00:00.000Z') }
    const result = await createWithdrawalRequestService(baseInput, NOW)
    expect(state.created[0]).toMatchObject({ orderId: 'order-9', orderReference: null })
    expect(result.isLate).toBe(false)
  })

  it('searches only the last 30 days, with the lowercase email', async () => {
    await createWithdrawalRequestService(baseInput, NOW)
    expect(state.emailSearches).toHaveLength(1)
    expect(state.emailSearches[0].email).toBe('ana@mail.com')
    expect(NOW.getTime() - state.emailSearches[0].since.getTime()).toBe(30 * 24 * 60 * 60 * 1000)
  })

  it('does not search by email when the typed number already matched an order', async () => {
    state.order = { id: 'order-1', referenceDate: NOW }
    await createWithdrawalRequestService({ ...baseInput, orderReference: '42' }, NOW)
    expect(state.emailSearches).toHaveLength(0)
  })

  it('falls back to the email when the typed number matches nothing', async () => {
    state.emailOrder = { id: 'order-9', referenceDate: NOW }
    await createWithdrawalRequestService({ ...baseInput, orderReference: '999' }, NOW)
    expect(state.created[0]).toMatchObject({ orderId: 'order-9', orderReference: '999' })
  })

  it('leaves the request unlinked when the email finds no single order', async () => {
    await createWithdrawalRequestService(baseInput, NOW)
    expect(state.created[0]).toMatchObject({ orderId: null })
  })

  it('is verified when the linked order was placed with the same email', async () => {
    state.emailOrder = { id: 'order-9', saleNumber: 7, customerEmail: 'Ana@Mail.com', referenceDate: NOW }
    const result = await createWithdrawalRequestService(baseInput, NOW)
    expect(result.verified).toBe(true)
    expect(result.orderNumber).toBe(7)
  })

  it('is not verified when the typed order has another email', async () => {
    state.order = { id: 'order-1', saleNumber: 3, customerEmail: 'otra@mail.com', referenceDate: NOW }
    const result = await createWithdrawalRequestService({ ...baseInput, orderReference: '3' }, NOW)
    expect(result.verified).toBe(false)
    expect(result.orderNumber).toBe(3)
  })

  it('is not verified, and has no order number, without a linked order', async () => {
    const result = await createWithdrawalRequestService(baseInput, NOW)
    expect(result.verified).toBe(false)
    expect(result.orderNumber).toBeNull()
  })

  it('is not verified when the linked order was not paid, even with the same email', async () => {
    state.order = { id: 'order-1', saleNumber: 3, customerEmail: 'ana@mail.com', paymentStatus: 'UNPAID', referenceDate: NOW }
    const result = await createWithdrawalRequestService({ ...baseInput, orderReference: '3' }, NOW)
    expect(result.verified).toBe(false)
    expect(state.created[0]).toMatchObject({ orderId: 'order-1' })
  })

  it('is verified when the order is paid or partly paid', async () => {
    state.order = { id: 'order-1', saleNumber: 3, customerEmail: 'ana@mail.com', paymentStatus: 'PARTIALLY_PAID', referenceDate: NOW }
    const result = await createWithdrawalRequestService({ ...baseInput, orderReference: '3' }, NOW)
    expect(result.verified).toBe(true)
  })
})
