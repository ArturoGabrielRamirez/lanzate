/**
 * Sale Number Concurrency — Integration Tests (M31)
 *
 * Against the real dev DB; only the `mercadopago` module is replaced. The sale
 * number is taken inside the transaction behind a per-store lock, so sales of
 * the same store submitted at once never collide on it: each one is created
 * on its first run, with consecutive numbers, and MercadoPago is asked about
 * each payment exactly once (before M31 a collision re-ran the whole sale,
 * MP call included). The same MP payment captured by two tills at once ends
 * in one sale and a clear "already used" for the other.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

// token-encryption reads this lazily on every call — the real .env value is a
// placeholder, so this test supplies a valid 32-byte key of its own.
process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

let mockPaymentById: Record<string, { status: string; transaction_amount: number; external_reference?: string | null }> = {}
let mpLookups: string[] = []

mock.module('mercadopago', () => ({
  Payment: class {
    async get({ id }: { id: string }) {
      mpLookups.push(id)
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
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'sale-number-concurrency-test@example.com'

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
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

function mpSale(mpPaymentId: string): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 1, price: 1000 }],
    payments: [{ method: 'MERCADOPAGO', amount: 1000, mpPaymentId }],
  }
}

function approve(mpPaymentId: string) {
  mockPaymentById[mpPaymentId] = { status: 'approved', transaction_amount: 1000, external_reference: `pos:${storeId}:${mpPaymentId}` }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'sale-number-conc', supabaseId: 'sale-number-conc' } })
  const store = await prisma.store.create({ data: { name: 'Sale Number Conc', subdomain: 'sale-number-concurrency-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'MERCADOPAGO' } })
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', accessTokenEncrypted: encryptToken('fake-access-token') },
  })
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-sale-number-conc', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'SALE-NUMBER-CONC', price: 1000, productId: product.id, storeId: product.storeId } })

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
  mpLookups = []
})

describe('sale number taken inside the transaction (M31)', () => {
  it('sales of the same store at once get consecutive numbers, each verified with MP once', async () => {
    const before = await prisma.order.findFirst({ where: { storeId }, orderBy: { saleNumber: 'desc' }, select: { saleNumber: true } })
    const ids = ['mp-conc-1', 'mp-conc-2', 'mp-conc-3', 'mp-conc-4', 'mp-conc-5']
    ids.forEach(approve)

    const results = await Promise.all(ids.map((id) => createPosOrderService(userId, mpSale(id))))

    const start = (before?.saleNumber ?? 0) + 1
    expect(results.map((r) => r.saleNumber).sort((a, b) => a - b)).toEqual(ids.map((_, i) => start + i))
    expect(mpLookups.sort()).toEqual([...ids].sort())
  })

  it('the same MP payment captured by two tills at once ends in one sale and "already used" for the other', async () => {
    approve('mp-conc-shared')

    const outcomes = await Promise.allSettled([
      createPosOrderService(userId, mpSale('mp-conc-shared')),
      createPosOrderService(userId, mpSale('mp-conc-shared')),
    ])

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled')
    const rejected = outcomes.filter((o): o is PromiseRejectedResult => o.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(ORDER_ERROR_MESSAGES.MP_PAYMENT_ALREADY_USED)
    expect(await prisma.orderPayment.count({ where: { mpPaymentId: 'mp-conc-shared' } })).toBe(1)
  })
})
