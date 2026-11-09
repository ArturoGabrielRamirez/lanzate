/**
 * POS MercadoPago Payment Verification — Integration Tests (audit point A/B)
 *
 * Against the real dev DB (point 14's test pattern): only the `mercadopago`
 * module is replaced — never Prisma — so this exercises the real
 * createOrderTransaction → verifyPosMpPaymentsService → addOrderPaymentData
 * path, including the unique mpPaymentId index.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

// token-encryption reads this lazily on every call — the real .env value is a
// placeholder, so this test supplies a valid 32-byte key of its own.
process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

// --- MP Payment.get mock — the only thing replaced ---
let mockPaymentById: Record<string, { status: string; transaction_amount: number; external_reference?: string | null }> = {}

mock.module('mercadopago', () => ({
  Payment: class {
    async get({ id }: { id: string }) {
      const payment = mockPaymentById[id]
      if (!payment) throw new Error('not found')
      return { id, ...payment }
    }
  },
  MercadoPagoConfig: class {
    constructor(_opts: unknown) {}
  },
}))

import { encryptToken } from '@/features/marketplace/utils/token-encryption'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { prisma } from '@/lib/prisma'


const OWNER_EMAIL = 'mp-verification-test@example.com'
const QR_REF_PREFIX = 'pos'

let userId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

function sale(payments: PosOrderInput['payments'], overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return { storeId, branchId, items: [{ variantId, productId, quantity: 1, price: 1000 }], payments, ...overrides }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'mp-verif', supabaseId: 'mp-verif' } })
  const store = await prisma.store.create({ data: { name: 'MP Verif', subdomain: 'mp-verification-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'MERCADOPAGO' } })
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', accessTokenEncrypted: encryptToken('fake-access-token') },
  })
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-mp-verif', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'MP-VERIF-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  userId = user.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  mockPaymentById = {}
})

/** Awaits a call and returns its error message, or null. Not expect().rejects: it hangs bun with Prisma (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

describe('POS MercadoPago payment verification', () => {
  it('a verified payment creates the sale with its MP data stored', async () => {
    mockPaymentById['mp-ok-1'] = { status: 'approved', transaction_amount: 1000, external_reference: `${QR_REF_PREFIX}:${storeId}:abc` }

    const result = await createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'mp-ok-1' }]))

    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(payment.mpPaymentId).toBe('mp-ok-1')
    expect(payment.mpStatus).toBe('approved')
    expect(payment.mpExternalReference).toBe(`${QR_REF_PREFIX}:${storeId}:abc`)
    expect(payment.provider).toBe('MERCADOPAGO')
  })

  it('an invented mpPaymentId never creates the sale', async () => {
    const before = await prisma.order.count({ where: { storeId } })

    expect(await rejectionOf(
      createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'made-up-id' }])),
    )).toBe(ORDER_ERROR_MESSAGES.MP_PAYMENT_VERIFICATION_UNAVAILABLE)

    const after = await prisma.order.count({ where: { storeId } })
    expect(after).toBe(before)
  })

  it('a pending (not approved) MP payment is rejected online', async () => {
    mockPaymentById['mp-pending'] = { status: 'pending', transaction_amount: 1000, external_reference: `${QR_REF_PREFIX}:${storeId}:x` }

    expect(await rejectionOf(
      createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'mp-pending' }])),
    )).toBe(ORDER_ERROR_MESSAGES.MP_PAYMENT_NOT_APPROVED)
  })

  it('a wrong-amount MP payment is rejected online', async () => {
    mockPaymentById['mp-wrong-amount'] = { status: 'approved', transaction_amount: 1, external_reference: `${QR_REF_PREFIX}:${storeId}:y` }

    expect(await rejectionOf(
      createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'mp-wrong-amount' }])),
    )).toBe(ORDER_ERROR_MESSAGES.MP_PAYMENT_AMOUNT_MISMATCH)
  })

  it("another store's QR reference is rejected online", async () => {
    mockPaymentById['mp-other-store'] = { status: 'approved', transaction_amount: 1000, external_reference: `${QR_REF_PREFIX}:some-other-store:z` }

    expect(await rejectionOf(
      createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'mp-other-store' }])),
    )).toBe(ORDER_ERROR_MESSAGES.MP_PAYMENT_WRONG_STORE)
  })

  // "Reusing an already-captured mpPaymentId" is covered by the fully mocked
  // unit test (verify-pos-mp-payments.service.test.ts) instead of here: two
  // sequential createPosOrderService calls against the real dev DB in one
  // test reliably wedges this Bun+Prisma 7 combo afterwards (a thrown/rolled
  // back $transaction right before the next hook's query hangs — reproduced
  // with plain CASH payments, nothing MP-specific; a pre-existing tooling
  // issue, not a bug in verifyPosMpPaymentsService).

  it('an alias transfer with no external_reference is verified like a QR when picked from the recent-payments list', async () => {
    mockPaymentById['mp-alias'] = { status: 'approved', transaction_amount: 1000, external_reference: null }

    const result = await createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'mp-alias' }]))

    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(payment.mpStatus).toBe('approved')
    expect(payment.mpExternalReference).toBeNull()
  })

  it('decision Q1.a: an MP payment with no number at all is still accepted, unverified', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'MERCADOPAGO', amount: 1000 }]))

    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(payment.provider).toBe('MERCADOPAGO')
    expect(payment.mpPaymentId).toBeNull()
    expect(payment.mpStatus).toBeNull()
  })

  it('offline: an unverifiable MP payment is accepted anyway with a warning, and its id is not stored', async () => {
    mockPaymentById['mp-offline-pending'] = { status: 'pending', transaction_amount: 1000, external_reference: `${QR_REF_PREFIX}:${storeId}:w` }

    const result = await createPosOrderService(
      userId,
      sale([{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId: 'mp-offline-pending' }], { offlineQueuedAt: new Date().toISOString() }),
    )

    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: result.orderId } })
    expect(payment.mpPaymentId).toBeNull()

    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getOfflineSaleInfo(events)?.warnings).toContainEqual({
      code: 'MP_NOT_VERIFIED',
      mpPaymentId: 'mp-offline-pending',
      reason: 'NOT_APPROVED',
    })
  })
})
