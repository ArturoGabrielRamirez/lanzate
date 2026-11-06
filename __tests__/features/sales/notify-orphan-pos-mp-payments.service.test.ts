/**
 * notifyOrphanPosMpPaymentsService Tests (block 1, audit C3,
 * agent-os/audits/sales-c3-orphan-pos-payment-notice.md)
 *
 * MercadoPago, Prisma and fireNotification are all mocked — no real API
 * calls or DB access. Same shape as
 * __tests__/features/marketplace/services/get-pos-mp-transfer-candidates.service.test.ts,
 * the sibling "search without a date filter, filter in code" service.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

// --- MP Payment.search mock ---
type MockMpPayment = {
  id: number
  status: string
  transaction_amount: number
  external_reference?: string | null
  date_created?: string
  date_approved?: string | null
}
let mockSearchResults: MockMpPayment[] = []
let mockSearchShouldThrow = false
// Per-call overrides, consumed in order — for "multiple stores, one search fails" (one
// Payment.search call per connected store, in the connections' order).
let mockSearchQueue: Array<{ results: MockMpPayment[] } | { error: true }> = []

mock.module('mercadopago', () => ({
  Payment: class {
    async search() {
      if (mockSearchQueue.length > 0) {
        const next = mockSearchQueue.shift()!
        if ('error' in next) throw new Error('MP API error')
        return { results: next.results }
      }
      if (mockSearchShouldThrow) throw new Error('MP API error')
      return { results: mockSearchResults }
    }
  },
  MercadoPagoConfig: class {},
}))

mock.module('@/features/marketplace/utils/get-mercadopago-config-for-token', () => ({
  getMercadoPagoConfigForToken: () => ({}),
}))

mock.module('@/features/marketplace/utils/token-encryption', () => ({
  decryptToken: (token: string) => `decrypted:${token}`,
}))

// --- Prisma mock ---
let mockConnections: Array<{ storeId: string; accessTokenEncrypted: string | null }> = []
let mockExistingMpPaymentIds: Set<string> = new Set()
let mockNotifiedMpPaymentIds: Set<string> = new Set()
let findManyConnectionsCalls = 0

mock.module('@/lib/prisma', () => ({
  prisma: {
    storeMercadoPagoConnection: {
      findMany: async () => {
        findManyConnectionsCalls += 1
        return mockConnections
      },
    },
    orderPayment: {
      findMany: async ({ where }: { where: { mpPaymentId: { in: string[] } } }) =>
        where.mpPaymentId.in.filter((id) => mockExistingMpPaymentIds.has(id)).map((mpPaymentId) => ({ mpPaymentId })),
    },
    notification: {
      findFirst: async ({ where }: { where: { payload: { equals: string } } }) =>
        mockNotifiedMpPaymentIds.has(where.payload.equals) ? { id: 'existing' } : null,
    },
  },
}))

// --- fireNotification mock ---
let fireNotificationCalls: Array<{ storeId: string; type: string; payload: Record<string, unknown>; permission?: string }> = []

mock.module('@/features/notifications/utils/fire-notification', () => ({
  fireNotification: (args: { storeId: string; type: string; payload: Record<string, unknown>; permission?: string }) => {
    fireNotificationCalls.push(args)
  },
}))

import { notifyOrphanPosMpPaymentsService } from '@/features/sales/services/notify-orphan-pos-mp-payments.service'

const STORE_ID = 'store-1'
const NOW = new Date('2026-11-04T15:00:00.000Z')
const OLD_ENOUGH = new Date(NOW.getTime() - 16 * 60 * 1000).toISOString() // 16 minutes ago
const TOO_RECENT = new Date(NOW.getTime() - 5 * 60 * 1000).toISOString() // 5 minutes ago

beforeEach(() => {
  mockConnections = [{ storeId: STORE_ID, accessTokenEncrypted: 'encrypted-token' }]
  mockSearchResults = []
  mockSearchShouldThrow = false
  mockSearchQueue = []
  mockExistingMpPaymentIds = new Set()
  mockNotifiedMpPaymentIds = new Set()
  fireNotificationCalls = []
  findManyConnectionsCalls = 0
})

describe('notifyOrphanPosMpPaymentsService', () => {
  it('notifies the owner about an approved POS payment older than 15 minutes with no sale on record', async () => {
    mockSearchResults = [
      { id: 1, status: 'approved', transaction_amount: 1500, external_reference: `pos:${STORE_ID}:abc`, date_approved: OLD_ENOUGH },
    ]

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result).toEqual({ checked: 1, notified: 1, failed: 0 })
    expect(fireNotificationCalls).toHaveLength(1)
    expect(fireNotificationCalls[0]).toMatchObject({
      storeId: STORE_ID,
      type: 'ORPHAN_POS_PAYMENT',
      payload: { mpPaymentId: '1', amount: 1500 },
    })
    // Goes to the owner only (no `permission`), per the decision ("se avisa al dueño")
    expect(fireNotificationCalls[0].permission).toBeUndefined()
  })

  it('does not notify a payment approved less than 15 minutes ago', async () => {
    mockSearchResults = [
      { id: 2, status: 'approved', transaction_amount: 1000, external_reference: `pos:${STORE_ID}:abc`, date_approved: TOO_RECENT },
    ]

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.notified).toBe(0)
    expect(fireNotificationCalls).toHaveLength(0)
  })

  it('does not notify a payment already captured by an OrderPayment (the sale was eventually created)', async () => {
    mockSearchResults = [
      { id: 3, status: 'approved', transaction_amount: 1000, external_reference: `pos:${STORE_ID}:abc`, date_approved: OLD_ENOUGH },
    ]
    mockExistingMpPaymentIds = new Set(['3'])

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.notified).toBe(0)
    expect(fireNotificationCalls).toHaveLength(0)
  })

  it('does not notify a payment already notified before (dedup)', async () => {
    mockSearchResults = [
      { id: 4, status: 'approved', transaction_amount: 1000, external_reference: `pos:${STORE_ID}:abc`, date_approved: OLD_ENOUGH },
    ]
    mockNotifiedMpPaymentIds = new Set(['4'])

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.notified).toBe(0)
    expect(fireNotificationCalls).toHaveLength(0)
  })

  it('does not notify a payment with no external_reference (a plain transfer, not a POS QR)', async () => {
    mockSearchResults = [{ id: 5, status: 'approved', transaction_amount: 1000, external_reference: null, date_approved: OLD_ENOUGH }]

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.notified).toBe(0)
  })

  it("does not notify a payment whose external_reference belongs to another store's QR", async () => {
    mockSearchResults = [
      { id: 6, status: 'approved', transaction_amount: 1000, external_reference: 'pos:other-store:abc', date_approved: OLD_ENOUGH },
    ]

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.notified).toBe(0)
  })

  it('does not notify a payment that is not approved', async () => {
    mockSearchResults = [
      { id: 7, status: 'pending', transaction_amount: 1000, external_reference: `pos:${STORE_ID}:abc`, date_approved: OLD_ENOUGH },
    ]

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.notified).toBe(0)
  })

  it('checks every connected store, and one failing search does not stop the rest', async () => {
    mockConnections = [
      { storeId: 'store-a', accessTokenEncrypted: 'token-a' },
      { storeId: 'store-b', accessTokenEncrypted: 'token-b' },
    ]
    mockSearchQueue = [
      { error: true },
      {
        results: [
          { id: 8, status: 'approved', transaction_amount: 1000, external_reference: 'pos:store-b:abc', date_approved: OLD_ENOUGH },
        ],
      },
    ]

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result.checked).toBe(2)
    expect(result.failed).toBe(1)
    expect(result.notified).toBe(1)
    expect(fireNotificationCalls).toHaveLength(1)
    expect(fireNotificationCalls[0].storeId).toBe('store-b')
  })

  it('does nothing when there are no connected stores', async () => {
    mockConnections = []

    const result = await notifyOrphanPosMpPaymentsService(NOW)

    expect(result).toEqual({ checked: 0, notified: 0, failed: 0 })
    expect(findManyConnectionsCalls).toBe(1)
  })
})
