/**
 * Storefront pays on Mercado Pago, no card form — Integration Tests (agent-os/audits/sales-block2-storefront-mp-redirect.md)
 *
 * Against the real dev DB, with the `mercadopago` module replaced by an
 * in-memory one that records every preference created or updated:
 *
 * - createMpPaymentLinkService: expiring link, no cash vouchers (M24),
 *   notification_url, external_reference, marketplace_fee; auto_return only
 *   for a public HTTPS origin; always init_point (never sandbox_init_point).
 * - getStorefrontMpPaymentLinkService (A5): only an open online order of the
 *   store in the URL, with Mercado Pago chosen and a balance due; charges the
 *   balance; reuses a still-valid link, replaces it when the amount changed.
 * - confirmStorefrontMpReturnService: applies only a payment Mercado Pago
 *   confirms for this very order — never what the URL says.
 * - retireOrderMpPaymentLinksService: paid in the store / cancelled → the
 *   pending links are cancelled and expired.
 * - A link for an older balance (A5): any payment in the store expires it, and
 *   if it is paid anyway the order gets an OVERPAID note.
 * - Order tracking: "Pagar con Mercado Pago" only when it applies (M26), and
 *   the instructions of the method the buyer chose (M18).
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 5).toString('base64')

type PreferenceBody = Record<string, unknown> & {
  items: { unit_price: number }[]
  back_urls?: { success: string }
  auto_return?: string
}

const created: PreferenceBody[] = []
const updated: { id: string; body: Record<string, unknown> }[] = []
const mpPayments = new Map<string, Record<string, unknown>>()
let nextPreference = 1

class FakeMpClient {
  constructor(_config?: unknown) {}
}

mock.module('mercadopago', () => ({
  MercadoPagoConfig: FakeMpClient,
  Preference: class {
    constructor(_config?: unknown) {}
    async create({ body }: { body: PreferenceBody }) {
      created.push(body)
      const id = `pref-${nextPreference++}`
      return { id, init_point: `https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=${id}`, sandbox_init_point: 'https://sandbox.example/never' }
    }
    async update({ id, updatePreferenceRequest }: { id: string; updatePreferenceRequest: Record<string, unknown> }) {
      updated.push({ id, body: updatePreferenceRequest })
      return { id }
    }
  },
  Payment: class {
    constructor(_config?: unknown) {}
    async get({ id }: { id: string }) {
      const payment = mpPayments.get(String(id))
      if (!payment) throw { status: 404, message: 'Payment not found' }
      return payment
    }
  },
  PreApproval: FakeMpClient,
  PaymentRefund: FakeMpClient,
  MerchantOrder: FakeMpClient,
  OAuth: FakeMpClient,
}))

import { createMpPaymentLinkService } from '@/features/marketplace/services/create-mp-payment-link.service'
import { encryptToken } from '@/features/marketplace/utils/token-encryption'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { retireOrderMpPaymentLinksService } from '@/features/sales/services/retire-order-mp-payment-links.service'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { getStorefrontOrderTrackingData } from '@/features/storefront/orders/data/get-storefront-order-tracking.data'
import { confirmStorefrontMpReturnService } from '@/features/storefront/orders/services/confirm-storefront-mp-return.service'
import { getStorefrontMpPaymentLinkService } from '@/features/storefront/orders/services/get-storefront-mp-payment-link.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'storefront-mp-link-test@example.com'
const SUBDOMAIN = 'sf-mp-link-test'
const SELLER = 4200001

let ownerId: string
let storeId: string
let branchId: string
let transferMethodId: string
let saleNumber = 1

const MP_CHOSEN = { branchPaymentMethodId: 'mp', method: 'MERCADOPAGO', customKey: null, label: null, surchargeType: 'PERCENTAGE', surchargeValue: 0 }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.notification.deleteMany({ where: { user: { email: OWNER_EMAIL } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function order(overrides: Partial<Prisma.OrderUncheckedCreateInput> = {}) {
  const row = await prisma.order.create({
    data: {
      storeId,
      branchId,
      channel: 'STOREFRONT',
      saleNumber: saleNumber++,
      subtotal: 100,
      total: 100,
      selectedPaymentMethod: MP_CHOSEN,
      ...overrides,
    },
  })
  return row.id
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'sf-mp-link', supabaseId: 'sf-mp-link' } })
  const store = await prisma.store.create({ data: { name: 'SF MP Link', subdomain: SUBDOMAIN, ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', mpSellerUserId: String(SELLER), accessTokenEncrypted: encryptToken('seller-token') },
  })
  const transfer = await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'TRANSFER', alias: 'mi.alias.mp' } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  ownerId = owner.id
  storeId = store.id
  branchId = branch.id
  transferMethodId = transfer.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  created.length = 0
  updated.length = 0
  mpPayments.clear()
})

/** Awaits a call and returns its error message, or null (never expect().rejects with DB work, see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

describe('createMpPaymentLinkService', () => {
  const base = {
    amount: 1500,
    currency: 'ARS',
    title: 'Pedido #0001',
    itemId: 'item-1',
    externalReference: 'order-1',
  }

  it('builds an expiring link without cash vouchers, charged to the store with Lanzate fee', async () => {
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000)
    const link = await createMpPaymentLinkService({ storeId, storeOwnerId: ownerId, expiresAt, ...base })

    const body = created[0]
    expect(body.expires).toBe(true)
    expect(body.expiration_date_to).toBe(expiresAt.toISOString())
    expect(body.payment_methods).toEqual({ excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] })
    expect(body.external_reference).toBe('order-1')
    expect(typeof body.marketplace_fee).toBe('number')
    expect(body.items[0].unit_price).toBe(1500)
    expect(link.initPoint).toContain('mercadopago.com.ar/checkout')
    expect(link.initPoint).not.toContain('sandbox')
  })

  it('asks Mercado Pago to come back on its own only for a public HTTPS page', async () => {
    const expiresAt = new Date(Date.now() + 60_000)
    const urls = (origin: string) => ({ success: `${origin}/ok`, pending: `${origin}/p`, failure: `${origin}/f` })

    await createMpPaymentLinkService({ storeId, storeOwnerId: ownerId, expiresAt, backUrls: urls('https://tienda.lanzate.app'), ...base })
    await createMpPaymentLinkService({ storeId, storeOwnerId: ownerId, expiresAt, backUrls: urls('http://tienda.localhost:3000'), ...base })
    await createMpPaymentLinkService({ storeId, storeOwnerId: ownerId, expiresAt, ...base })

    expect(created.map((b) => b.auto_return ?? null)).toEqual(['approved', null, null])
  })
})

describe('getStorefrontMpPaymentLinkService — who can get a link (A5)', () => {
  it('an open online order with Mercado Pago chosen gets a link back to its own page', async () => {
    const orderId = await order()
    const link = await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)

    expect(link.initPoint).toContain('pref_id=')
    const backUrls = created[0].back_urls as { success: string; pending: string; failure: string }
    expect(backUrls.success).toContain(`/s/${SUBDOMAIN}/orders/${orderId}`)
    expect(backUrls.success).toContain('mp=success')
    expect(backUrls.failure).toContain('mp=failure')
    const rows = await prisma.orderPayment.findMany({ where: { orderId } })
    expect(rows).toHaveLength(1)
    expect(rows[0].status).toBe('PENDING')
    expect(rows[0].mpExternalReference).toBe(orderId)
  })

  it('refuses POS sales, other stores, cancelled or paid orders, and another chosen method', async () => {
    const pos = await order({ channel: 'POS' })
    const cancelled = await order({ lifecycleStatus: 'CANCELLED' })
    const paid = await order({ paidTotal: 100, paymentStatus: 'PAID' })
    const transfer = await order({ selectedPaymentMethod: { ...MP_CHOSEN, method: 'TRANSFER', branchPaymentMethodId: transferMethodId } })
    const fine = await order()

    expect(await rejectionOf(getStorefrontMpPaymentLinkService(pos, SUBDOMAIN))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
    expect(await rejectionOf(getStorefrontMpPaymentLinkService(fine, 'otra-tienda'))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
    expect(await rejectionOf(getStorefrontMpPaymentLinkService(cancelled, SUBDOMAIN))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
    expect(await rejectionOf(getStorefrontMpPaymentLinkService(paid, SUBDOMAIN))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_ALREADY_PAID)
    expect(await rejectionOf(getStorefrontMpPaymentLinkService(transfer, SUBDOMAIN))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_NOT_SELECTED)
    expect(created).toHaveLength(0)
  })

  it('charges the balance, not the total', async () => {
    const orderId = await order({ paidTotal: 30, paymentStatus: 'PARTIALLY_PAID' })
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)

    expect(created[0].items[0].unit_price).toBe(70)
  })

  it('reuses a valid link for the same amount, and replaces it when the amount changed', async () => {
    const orderId = await order()
    const first = await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    const again = await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    expect(again.initPoint).toBe(first.initPoint)
    expect(created).toHaveLength(1)

    await prisma.order.update({ where: { id: orderId }, data: { paidTotal: 40, paymentStatus: 'PARTIALLY_PAID' } })
    const replaced = await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)

    expect(replaced.initPoint).not.toBe(first.initPoint)
    expect(created[1].items[0].unit_price).toBe(60)
    expect(updated.map((u) => u.id)).toEqual(['pref-' + first.initPoint.split('pref-')[1]])
    const statuses = (await prisma.orderPayment.findMany({ where: { orderId }, orderBy: { createdAt: 'asc' } })).map((r) => r.status)
    expect(statuses).toEqual(['CANCELLED', 'PENDING'])
  })

  it('replaces an expired link', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    const later = new Date(Date.now() + 31 * 60 * 1000)
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN, later)

    expect(created).toHaveLength(2)
  })
})

describe('confirmStorefrontMpReturnService — back from Mercado Pago', () => {
  function mpPayment(id: number, orderId: string, status = 'approved') {
    mpPayments.set(String(id), {
      id,
      status,
      status_detail: status === 'approved' ? 'accredited' : 'cc_rejected_other_reason',
      transaction_amount: 100,
      currency_id: 'ARS',
      external_reference: orderId,
      collector_id: SELLER,
      date_approved: new Date().toISOString(),
    })
  }

  it("applies an approved payment of this order and the order is paid", async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    mpPayment(9_100_001, orderId)

    const result = await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100001')

    expect(result).toEqual({ mpStatus: 'approved', paid: true })
  })

  it("never applies another order's payment", async () => {
    const orderId = await order()
    const other = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    mpPayment(9_100_002, other)

    expect(await rejectionOf(confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100002'))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_NOT_PAYABLE)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).paymentStatus).toBe('UNPAID')
  })

  it('a rejected payment leaves the order unpaid, whatever the URL said', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    mpPayment(9_100_003, orderId, 'rejected')

    const result = await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100003')

    expect(result).toEqual({ mpStatus: 'rejected', paid: false })
  })

  it('a payment already captured is answered from the order, without asking Mercado Pago again (A5)', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    mpPayment(9_100_004, orderId)
    await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100004')
    mpPayments.clear()

    const again = await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100004')

    expect(again).toEqual({ mpStatus: 'approved', paid: true })
  })
})

describe('retireOrderMpPaymentLinksService — paid in the store or cancelled', () => {
  it('cancels the pending link rows and expires their preferences', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)

    await retireOrderMpPaymentLinksService(orderId)

    expect((await prisma.orderPayment.findMany({ where: { orderId } })).map((r) => r.status)).toEqual(['CANCELLED'])
    expect(updated).toHaveLength(1)
    expect(updated[0].body.expires).toBe(true)
  })
})

describe('order tracking — pay button (M26) and chosen-method instructions (M18)', () => {
  it('offers Mercado Pago only for an open order with a balance and Mercado Pago chosen', async () => {
    const open = await order()
    const paid = await order({ paidTotal: 100, paymentStatus: 'PAID' })
    const transfer = await order({ selectedPaymentMethod: { ...MP_CHOSEN, method: 'TRANSFER', branchPaymentMethodId: transferMethodId } })

    const openData = await getStorefrontOrderTrackingData(open, SUBDOMAIN)
    expect(openData?.canPayWithMercadoPago).toBe(true)
    expect(openData?.balanceDue).toBe(100)
    expect(openData?.paymentMethod).toBeNull()
    expect((await getStorefrontOrderTrackingData(paid, SUBDOMAIN))?.canPayWithMercadoPago).toBe(false)
    expect((await getStorefrontOrderTrackingData(transfer, SUBDOMAIN))?.canPayWithMercadoPago).toBe(false)
  })

  it('shows the instructions of the method the buyer chose, not the branch first one', async () => {
    const transfer = await order({ selectedPaymentMethod: { ...MP_CHOSEN, method: 'TRANSFER', branchPaymentMethodId: transferMethodId } })

    const data = await getStorefrontOrderTrackingData(transfer, SUBDOMAIN)

    expect(data?.paymentMethod?.type).toBe('TRANSFER')
    expect(data?.paymentMethod?.alias).toBe('mi.alias.mp')
  })

  it('an order from before the choice was saved gets no instructions when the branch has several methods', async () => {
    const legacy = await order({ selectedPaymentMethod: Prisma.DbNull })

    expect((await getStorefrontOrderTrackingData(legacy, SUBDOMAIN))?.paymentMethod).toBeNull()
  })
})

describe('a link for an older balance (A5)', () => {
  function approved(id: number, orderId: string, amount: number) {
    mpPayments.set(String(id), {
      id,
      status: 'approved',
      status_detail: 'accredited',
      transaction_amount: amount,
      currency_id: 'ARS',
      external_reference: orderId,
      collector_id: SELLER,
      date_approved: new Date().toISOString(),
    })
  }

  async function issueCodes(orderId: string) {
    const notes = await prisma.orderEvent.findMany({ where: { orderId, type: 'NOTE_ADDED' }, select: { metadata: true } })
    return notes.flatMap((n) => ((n.metadata as { paymentIssues?: { code: string; expected?: number }[] } | null)?.paymentIssues ?? []))
  }

  /** What a partial payment in the store leaves: a captured row and the paid total (the link is retired apart). */
  async function paidInStore(orderId: string, amount: number, paymentStatus: 'PARTIALLY_PAID' | 'PAID') {
    await prisma.orderPayment.create({ data: { orderId, method: 'CASH', status: 'CAPTURED', amount, currency: 'ARS', paidAt: new Date() } })
    await prisma.order.update({ where: { id: orderId }, data: { paidTotal: amount, paymentStatus } })
    await retireOrderMpPaymentLinksService(orderId)
  }

  it('a partial payment in the store expires the pending link, and the next one is for the new balance', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)

    const result = await addOrderPaymentService(ownerId, storeId, { orderId, payments: [{ method: 'CASH', amount: 40 }] })

    expect(result.paymentStatus).toBe('PARTIALLY_PAID')
    const link = (await prisma.orderPayment.findFirstOrThrow({ where: { orderId, method: 'MERCADOPAGO' } })).status
    expect(link).toBe('CANCELLED')
    expect(updated).toHaveLength(1)

    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    expect(created[1].items[0].unit_price).toBe(60)
  })

  it('the old link paid after a partial payment in the store leaves an OVERPAID note with the balance it owed', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    await paidInStore(orderId, 40, 'PARTIALLY_PAID')
    approved(9_100_101, orderId, 100)

    await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100101')

    const after = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(after.paidTotal.toNumber()).toBe(140)
    expect(await issueCodes(orderId)).toEqual([expect.objectContaining({ code: 'OVERPAID', expected: 60 })])
  })

  it('the old link paid after the order was paid in full in the store is noted too', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    await paidInStore(orderId, 100, 'PAID')
    approved(9_100_102, orderId, 100)

    await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100102')

    expect(await issueCodes(orderId)).toEqual([expect.objectContaining({ code: 'OVERPAID', expected: 0 })])
  })

  it('the new link for the balance, paid exactly, leaves no note', async () => {
    const orderId = await order()
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    await paidInStore(orderId, 40, 'PARTIALLY_PAID')
    await getStorefrontMpPaymentLinkService(orderId, SUBDOMAIN)
    approved(9_100_103, orderId, 60)

    const result = await confirmStorefrontMpReturnService(orderId, SUBDOMAIN, '9100103')

    expect(result.paid).toBe(true)
    expect(await issueCodes(orderId)).toEqual([])
  })
})
