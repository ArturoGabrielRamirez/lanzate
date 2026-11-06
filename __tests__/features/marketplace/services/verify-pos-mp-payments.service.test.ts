/**
 * verifyPosMpPaymentsService Tests
 *
 * The server never trusted the mpPaymentId the POS screen sent (audit point
 * A) — this re-checks every MERCADOPAGO row against MP itself. MP's client
 * and Prisma are mocked — never contaminate this with mocks of the module
 * under test.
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

// --- MP Payment.get mock ---
let mockPaymentById: Record<
  string,
  { status: string; status_detail?: string; transaction_amount: number; currency_id?: string; external_reference?: string | null }
> = {}
let mockGetShouldThrow = false

mock.module('mercadopago', () => ({
  Payment: class {
    async get({ id }: { id: string }) {
      if (mockGetShouldThrow) throw new Error('MP API error')
      const payment = mockPaymentById[id]
      if (!payment) throw new Error('not found')
      return { id, ...payment }
    }
  },
  MercadoPagoConfig: class {},
}))

// --- Prisma mock (OrderPayment uniqueness check) ---
let mockExistingMpPaymentIds: Set<string> = new Set()

mock.module('@/lib/prisma', () => ({
  prisma: {
    orderPayment: {
      findFirst: async ({ where }: { where: { mpPaymentId: string } }) =>
        mockExistingMpPaymentIds.has(where.mpPaymentId) ? { id: 'existing-payment' } : null,
    },
  },
}))

import { verifyPosMpPaymentsService } from '@/features/marketplace/services/verify-pos-mp-payments.service'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'

beforeEach(() => {
  mockConnection = { status: 'CONNECTED', accessTokenEncrypted: 'encrypted-token' }
  mockPaymentById = {}
  mockGetShouldThrow = false
  mockExistingMpPaymentIds = new Set()
})

const STORE_ID = 'store-1'
const QR_REF = `pos:${STORE_ID}:abc123`

describe('verifyPosMpPaymentsService', () => {
  it('returns no verification needed when there are no MERCADOPAGO payments', async () => {
    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'CASH', amount: 1000 }],
      offline: false,
    })

    expect(result.verifiedById.size).toBe(0)
    expect(result.warnings).toHaveLength(0)
  })

  it('verifies an approved payment with the exact amount and the store QR prefix', async () => {
    mockPaymentById['mp-1'] = {
      status: 'approved',
      status_detail: 'accredited',
      transaction_amount: 1500,
      external_reference: QR_REF,
    }

    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-1' }],
      offline: false,
    })

    const verified = result.verifiedById.get('mp-1')
    expect(verified?.mpStatus).toBe('approved')
    expect(verified?.mpStatusDetail).toBe('accredited')
    expect(verified?.mpExternalReference).toBe(QR_REF)
  })

  it('accepts a payment with no external_reference (alias transfer picked from the recent-payments list)', async () => {
    mockPaymentById['mp-2'] = { status: 'approved', transaction_amount: 500, external_reference: null }

    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'MERCADOPAGO', amount: 500, mpPaymentId: 'mp-2' }],
      offline: false,
    })

    expect(result.verifiedById.get('mp-2')?.mpExternalReference).toBeNull()
  })

  it('rejects a payment that is not approved', async () => {
    mockPaymentById['mp-3'] = { status: 'pending', transaction_amount: 1500, external_reference: QR_REF }

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-3' }],
        offline: false,
      }),
    ).rejects.toThrow()
  })

  it('rejects a payment for a different amount', async () => {
    mockPaymentById['mp-4'] = { status: 'approved', transaction_amount: 999, external_reference: QR_REF }

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-4' }],
        offline: false,
      }),
    ).rejects.toThrow()
  })

  // A4: the sale records the payment in pesos, so USD 1.500 must not pass as ARS 1.500
  it('rejects a payment in another currency, with its own message', async () => {
    mockPaymentById['mp-usd'] = { status: 'approved', transaction_amount: 1500, currency_id: 'USD', external_reference: QR_REF }

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-usd' }],
        offline: false,
      }),
    ).rejects.toThrow(ORDER_ERROR_MESSAGES.MP_PAYMENT_CURRENCY_MISMATCH)
  })

  it('accepts a payment in pesos, and one where MP sends no currency', async () => {
    mockPaymentById['mp-ars'] = { status: 'approved', transaction_amount: 1500, currency_id: 'ARS', external_reference: QR_REF }
    mockPaymentById['mp-nocur'] = { status: 'approved', transaction_amount: 700, external_reference: null }

    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [
        { method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-ars' },
        { method: 'MERCADOPAGO', amount: 700, mpPaymentId: 'mp-nocur' },
      ],
      offline: false,
    })

    expect([...result.verifiedById.keys()]).toEqual(['mp-ars', 'mp-nocur'])
  })

  it('offline: a payment in another currency becomes a warning and stays unverified', async () => {
    mockPaymentById['mp-usd-off'] = { status: 'approved', transaction_amount: 1500, currency_id: 'USD', external_reference: QR_REF }

    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-usd-off' }],
      offline: true,
    })

    expect(result.verifiedById.size).toBe(0)
    expect(result.warnings).toEqual([{ code: 'MP_NOT_VERIFIED', mpPaymentId: 'mp-usd-off', reason: 'CURRENCY_MISMATCH' }])
  })

  it("rejects a payment whose external_reference is not this store's POS prefix", async () => {
    mockPaymentById['mp-5'] = {
      status: 'approved',
      transaction_amount: 1500,
      external_reference: `pos:another-store:xyz`,
    }

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-5' }],
        offline: false,
      }),
    ).rejects.toThrow()
  })

  it('rejects a payment id already captured on another sale', async () => {
    mockPaymentById['mp-6'] = { status: 'approved', transaction_amount: 1500, external_reference: QR_REF }
    mockExistingMpPaymentIds = new Set(['mp-6'])

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-6' }],
        offline: false,
      }),
    ).rejects.toThrow()
  })

  it('rejects when MP does not respond', async () => {
    mockGetShouldThrow = true

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-7' }],
        offline: false,
      }),
    ).rejects.toThrow()
  })

  it('rejects when the store has no MP connection at all', async () => {
    mockConnection = null

    await expect(
      verifyPosMpPaymentsService({
        storeId: STORE_ID,
        payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-8' }],
        offline: false,
      }),
    ).rejects.toThrow()
  })

  it('offline: never throws — records a warning instead and leaves the payment unverified', async () => {
    mockPaymentById['mp-9'] = { status: 'pending', transaction_amount: 1500, external_reference: QR_REF }

    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-9' }],
      offline: true,
    })

    expect(result.verifiedById.size).toBe(0)
    expect(result.warnings).toEqual([{ code: 'MP_NOT_VERIFIED', mpPaymentId: 'mp-9', reason: 'NOT_APPROVED' }])
  })

  it('offline: MP unreachable also becomes a warning, never a rejection', async () => {
    mockGetShouldThrow = true

    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'MERCADOPAGO', amount: 1500, mpPaymentId: 'mp-10' }],
      offline: true,
    })

    expect(result.warnings).toEqual([{ code: 'MP_NOT_VERIFIED', mpPaymentId: 'mp-10', reason: 'UNAVAILABLE' }])
  })

  it('ignores MERCADOPAGO rows without an mpPaymentId (unverified alias transfer, decision Q1.a)', async () => {
    const result = await verifyPosMpPaymentsService({
      storeId: STORE_ID,
      payments: [{ method: 'MERCADOPAGO', amount: 1500 }],
      offline: false,
    })

    expect(result.verifiedById.size).toBe(0)
    expect(result.warnings).toHaveLength(0)
  })
})
