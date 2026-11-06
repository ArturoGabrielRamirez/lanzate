/**
 * getPosMpTransferCandidatesService Tests
 *
 * Regression for the "Transferencias recibidas" list never finding a real
 * transfer: a previous version filtered by date at the MP search call
 * itself (`range: 'date_approved', begin_date: sinceISO`), which came back
 * empty with no visible error. The since-cutoff (and every other condition)
 * is now applied in code after a plain search — the same shape
 * getMpRecentPaymentsService uses, which is proven to work.
 *
 * MP's client and Prisma are mocked — no real API calls or DB access.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test'

// --- MP connection + token mocks ---
let mockConnection: { status: string; accessTokenEncrypted: string | null } | null = {
  status: 'CONNECTED',
  accessTokenEncrypted: 'encrypted-token',
}

mock.module('@/features/marketplace/data/get-store-mp-connection.data', () => ({
  getStoreMpConnectionData: async () => mockConnection,
}))

mock.module('@/features/marketplace/utils/token-encryption', () => ({
  decryptToken: (token: string) => `decrypted:${token}`,
}))

mock.module('@/features/marketplace/utils/get-mercadopago-config-for-token', () => ({
  getMercadoPagoConfigForToken: () => ({}),
}))

// --- MP Payment.search mock — captures the options it was called with ---
let mockSearchResults: Array<{
  id: number
  status: string
  transaction_amount: number
  currency_id?: string
  external_reference?: string | null
  date_created?: string
  date_approved?: string | null
  payer?: { email?: string }
  operation_type?: string
}> = []
let mockSearchShouldThrow = false
let lastSearchOptions: Record<string, unknown> | undefined

mock.module('mercadopago', () => ({
  Payment: class {
    async search({ options }: { options?: Record<string, unknown> } = {}) {
      lastSearchOptions = options
      if (mockSearchShouldThrow) throw new Error('MP API error')
      return { results: mockSearchResults }
    }
  },
  MercadoPagoConfig: class {},
}))

// --- Prisma mock (already-used check) ---
let mockExistingMpPaymentIds: Set<string> = new Set()

mock.module('@/lib/prisma', () => ({
  prisma: {
    orderPayment: {
      findMany: async ({ where }: { where: { mpPaymentId: { in: string[] } } }) =>
        where.mpPaymentId.in.filter((id) => mockExistingMpPaymentIds.has(id)).map((mpPaymentId) => ({ mpPaymentId })),
    },
  },
}))

import { getPosMpTransferCandidatesService } from '@/features/marketplace/services/get-pos-mp-transfer-candidates.service'

const STORE_ID = 'store-1'
const NOW = new Date('2026-10-29T15:00:00.000Z')
const BEFORE = new Date('2026-10-29T14:00:00.000Z').toISOString()
const AFTER = new Date('2026-10-29T15:05:00.000Z').toISOString()

beforeEach(() => {
  mockConnection = { status: 'CONNECTED', accessTokenEncrypted: 'encrypted-token' }
  mockSearchResults = []
  mockSearchShouldThrow = false
  mockExistingMpPaymentIds = new Set()
  lastSearchOptions = undefined
})

describe('getPosMpTransferCandidatesService', () => {
  it('finds an approved transfer with no external_reference approved after sinceISO', async () => {
    mockSearchResults = [
      { id: 1, status: 'approved', transaction_amount: 500, external_reference: null, date_approved: AFTER, payer: { email: 'buyer@test.com' } },
    ]

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ mpPaymentId: '1', amount: 500, payerEmail: 'buyer@test.com' })
  })

  it('does not ask MP to filter by date at search time (the bug being fixed)', async () => {
    await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(lastSearchOptions?.range).toBeUndefined()
    expect(lastSearchOptions?.begin_date).toBeUndefined()
    expect(lastSearchOptions?.end_date).toBeUndefined()
  })

  it('excludes a payment approved before sinceISO', async () => {
    mockSearchResults = [{ id: 2, status: 'approved', transaction_amount: 500, external_reference: null, date_approved: BEFORE }]

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toHaveLength(0)
  })

  it('falls back to date_created when date_approved is missing, for the since comparison', async () => {
    mockSearchResults = [{ id: 3, status: 'approved', transaction_amount: 500, external_reference: null, date_created: AFTER, date_approved: null }]

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toHaveLength(1)
  })

  it('excludes a payment that has an external_reference (QR / storefront)', async () => {
    mockSearchResults = [{ id: 4, status: 'approved', transaction_amount: 500, external_reference: 'pos:store-1:abc', date_approved: AFTER }]

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toHaveLength(0)
  })

  it('excludes a payment that is not approved', async () => {
    mockSearchResults = [{ id: 5, status: 'pending', transaction_amount: 500, external_reference: null, date_approved: AFTER }]

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toHaveLength(0)
  })

  // A4: the sale would reject it anyway — the cashier shouldn't be offered it
  it('excludes a transfer in another currency, keeps one in pesos', async () => {
    mockSearchResults = [
      { id: 7, status: 'approved', transaction_amount: 500, currency_id: 'USD', external_reference: null, date_approved: AFTER },
      { id: 8, status: 'approved', transaction_amount: 500, currency_id: 'ARS', external_reference: null, date_approved: AFTER },
    ]

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result.map((c) => c.mpPaymentId)).toEqual(['8'])
  })

  it('excludes a payment already captured on another sale', async () => {
    mockSearchResults = [{ id: 6, status: 'approved', transaction_amount: 500, external_reference: null, date_approved: AFTER }]
    mockExistingMpPaymentIds = new Set(['6'])

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toHaveLength(0)
  })

  it('returns an empty list, never throws, when MP search fails', async () => {
    mockSearchShouldThrow = true

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toEqual([])
  })

  it('returns an empty list when the store has no MP connection', async () => {
    mockConnection = null

    const result = await getPosMpTransferCandidatesService(STORE_ID, NOW.toISOString())

    expect(result).toEqual([])
  })
})
