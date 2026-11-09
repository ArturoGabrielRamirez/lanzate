/**
 * Reservations expire, and the store can't be emptied with fake orders — Integration Tests
 * (agent-os/audits/sales-block3-reservations-and-abuse.md)
 *
 * Against the real dev DB, with the `mercadopago` module replaced by an
 * in-memory one (payments by id / search by external_reference):
 *
 * - an online order's reservation gets the store's deadline (Mercado Pago in
 *   minutes, the rest in hours); an expired one stops counting at once;
 * - charging an order whose reservation expired: in the store it's a normal
 *   sale (sin stock if sold meanwhile); a Mercado Pago payment takes what's
 *   left and notes the rest;
 * - M1: two lines of the same variant can't reserve more than there is;
 * - M2: the webhook doesn't deduct again what the store already did;
 * - M4: cancel and charge at the same time never leave "cancelled and paid";
 * - M23: a payment on a cancelled order is recorded with a note, no stock;
 * - the expiry job cancels only expired unpaid orders, and charges instead a
 *   Mercado Pago order that turns out paid;
 * - "Extender reserva", and the limits against fake orders.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(90000)

process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString('base64')

const mpPayments = new Map<string, Record<string, unknown>>()
class FakeMpClient {
  constructor(_config?: unknown) {}
}
mock.module('mercadopago', () => ({
  MercadoPagoConfig: FakeMpClient,
  Payment: class {
    constructor(_config?: unknown) {}
    async get({ id }: { id: string }) {
      const payment = mpPayments.get(String(id))
      if (!payment) throw { status: 404, message: 'Payment not found' }
      return payment
    }
    async search({ options }: { options: { external_reference: string } }) {
      return { results: [...mpPayments.values()].filter((p) => p.external_reference === options.external_reference) }
    }
  },
  Preference: class {
    constructor(_config?: unknown) {}
    async create() {
      return { id: 'pref-x', init_point: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-x' }
    }
    async update() {
      return {}
    }
  },
  PreApproval: FakeMpClient,
  PaymentRefund: FakeMpClient,
  MerchantOrder: FakeMpClient,
  OAuth: FakeMpClient,
}))

import { toMpPaymentData } from '@/features/billing/utils/getMercadoPagoPayment'
import { encryptToken } from '@/features/marketplace/utils/token-encryption'
import { getVariantStockOverviewData } from '@/features/products/data/get-variant-stock-overview.data'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { RESERVATION_EXPIRED_REASON } from '@/features/sales/constants/reservation-expiry.constants'
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { applyMpPaymentToOrderService } from '@/features/sales/services/apply-mp-payment-to-order.service'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { expireReservationsService } from '@/features/sales/services/expire-reservations.service'
import { extendOrderReservationService } from '@/features/sales/services/extend-order-reservation.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import { getMpPaymentIssues } from '@/features/sales/utils/mp-payment-issues'
import { reservationDeadline } from '@/features/sales/utils/reservation-deadline'
import { GUEST_ORDER_ERROR_MESSAGES } from '@/features/storefront/orders/constants/guest-order.messages'
import { getStorefrontOrderTrackingData } from '@/features/storefront/orders/data/get-storefront-order-tracking.data'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { getStorefrontMpPaymentLinkService } from '@/features/storefront/orders/services/get-storefront-mp-payment-link.service'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'reservation-expiry-test@example.com'
const SELLER = 4300001

let ownerId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string
let mpMethodId: string
let cashMethodId: string
let buyerCounter = 0
let nextMpId = (Date.now() % 1_000_000_000) * 10

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderPaymentWebhookEvent.deleteMany({ where: { orderPayment: where } })
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.notification.deleteMany({ where: { user: { email: OWNER_EMAIL } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

async function setStock(quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

const stock = async () => (await prisma.variantInventory.findUniqueOrThrow({ where: { variantId_branchId: { variantId, branchId } } })).quantity

/** A new buyer each time, so the fake-order limits never get in the way of other tests. */
function input(overrides: Partial<CreateStorefrontOrderInput> = {}): CreateStorefrontOrderInput {
  buyerCounter += 1
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 2 }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: `buyer-${buyerCounter}@example.com`,
    paymentMethodId: cashMethodId,
    ...overrides,
  }
}

async function placeOrder(overrides: Partial<CreateStorefrontOrderInput> = {}) {
  return (await createStorefrontOrderService(null, input(overrides))).orderId
}

async function expireNow(orderId: string, minutesAgo = 10) {
  await prisma.inventoryReservation.updateMany({ where: { orderId }, data: { expiresAt: new Date(Date.now() - minutesAgo * 60_000) } })
}

function approvedPayment(orderId: string, amount: number) {
  const id = nextMpId++
  const payment = {
    id,
    status: 'approved',
    status_detail: 'accredited',
    transaction_amount: amount,
    transaction_amount_refunded: 0,
    currency_id: 'ARS',
    external_reference: orderId,
    collector_id: SELLER,
    date_approved: new Date().toISOString(),
  }
  mpPayments.set(String(id), payment)
  return payment
}

async function mpPaymentRow(orderId: string, amount: number) {
  await prisma.orderPayment.create({
    data: { orderId, method: 'MERCADOPAGO', provider: 'MERCADOPAGO', status: 'PENDING', amount, mpExternalReference: orderId, mpPreferenceId: `pref-${orderId}` },
  })
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'res-expiry', supabaseId: 'res-expiry' } })
  const store = await prisma.store.create({ data: { name: 'Res Expiry', subdomain: 'res-expiry-test', ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-res-expiry', storeId: store.id, status: 'ACTIVE' } })
  const variant = await prisma.productVariant.create({ data: { sku: 'RES-EXP-1', price: 100, productId: product.id, storeId: product.storeId } })
  const mp = await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'MERCADOPAGO' } })
  const cash = await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', mpSellerUserId: String(SELLER), accessTokenEncrypted: encryptToken('seller-token') },
  })
  ownerId = owner.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
  mpMethodId = mp.id
  cashMethodId = cash.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  mpPayments.clear()
  await setStock(10)
  // Previous tests' open orders would keep holding stock
  await prisma.inventoryReservation.updateMany({ where: { order: { storeId } }, data: { status: 'RELEASED' } })
})

describe('the reservation has a deadline', () => {
  it('pure rule: Mercado Pago in minutes, the rest in hours', () => {
    const now = new Date('2026-10-29T12:00:00Z')
    const settings = { reservationMinutesMercadoPago: 30, reservationHoursOther: 48 }
    expect(reservationDeadline('MERCADOPAGO', settings, now).toISOString()).toBe('2026-10-29T12:30:00.000Z')
    expect(reservationDeadline('CASH', settings, now).toISOString()).toBe('2026-10-31T12:00:00.000Z')
    expect(reservationDeadline(null, settings, now).toISOString()).toBe('2026-10-31T12:00:00.000Z')
  })

  it("an online order's reservation uses the store's deadline for the chosen method", async () => {
    const before = Date.now()
    const mpOrder = await placeOrder({ paymentMethodId: mpMethodId })
    const cashOrder = await placeOrder()

    const mpRes = await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId: mpOrder } })
    const cashRes = await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId: cashOrder } })
    expect(mpRes.expiresAt!.getTime() - before).toBeGreaterThan(29 * 60_000)
    expect(mpRes.expiresAt!.getTime() - before).toBeLessThan(31 * 60_000)
    expect(cashRes.expiresAt!.getTime() - before).toBeGreaterThan(47 * 3600_000)
  })

  it('an expired reservation stops counting in the POS, the storefront and "Ajustar stock"', async () => {
    const orderId = await placeOrder()
    expect(await sumActiveReservedQuantity(prisma, variantId, branchId)).toBe(2)

    await expireNow(orderId)

    expect(await sumActiveReservedQuantity(prisma, variantId, branchId)).toBe(0)
    const overview = await getVariantStockOverviewData(variantId, storeId)
    expect(overview?.branches.find((b) => b.branchId === branchId)?.reserved).toBe(0)
  })

  it('M1: two lines of the same variant cannot reserve more than there is', async () => {
    await setStock(5)
    const message = await rejectionOf(
      createStorefrontOrderService(null, input({ items: [{ variantId, productId, quantity: 3 }, { variantId, productId, quantity: 3 }] })),
    )
    expect(message).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
  })
})

describe('charging an order whose reservation expired', () => {
  it('in the store: a normal sale if the units are still there', async () => {
    const orderId = await placeOrder()
    await expireNow(orderId)

    await addOrderPaymentService(ownerId, storeId, { orderId, payments: [{ method: 'CASH', amount: 200 }] })

    expect(await stock()).toBe(8)
    expect((await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId } })).status).toBe('RELEASED')
  })

  it('in the store: "sin stock" if they were sold meanwhile', async () => {
    const orderId = await placeOrder()
    await expireNow(orderId)
    await setStock(1)

    const message = await rejectionOf(addOrderPaymentService(ownerId, storeId, { orderId, payments: [{ method: 'CASH', amount: 200 }] }))

    expect(message).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
    expect(await stock()).toBe(1)
  })

  it('a Mercado Pago payment takes what is left and notes the rest', async () => {
    const orderId = await placeOrder({ paymentMethodId: mpMethodId })
    await mpPaymentRow(orderId, 200)
    await expireNow(orderId, 1)
    await setStock(1)

    await applyMpPaymentToOrderService({ storeId, mpSellerUserId: String(SELLER), mpPayment: toMpPaymentData(approvedPayment(orderId, 200)) })

    expect(await stock()).toBe(0)
    const notes = await prisma.orderEvent.findMany({ where: { orderId, type: 'NOTE_ADDED' } })
    const warnings = notes.flatMap((n) => ((n.metadata as { stockWarnings?: { code: string; quantity: number }[] } | null)?.stockWarnings ?? []))
    expect(warnings).toEqual([expect.objectContaining({ code: 'STOCK_SHORT', quantity: 1 })])
  })
})

describe('races and late payments', () => {
  it('M2: the webhook does not deduct again what the store already did', async () => {
    const orderId = await placeOrder({ paymentMethodId: mpMethodId })
    await mpPaymentRow(orderId, 200)
    const payment = toMpPaymentData(approvedPayment(orderId, 200))

    await Promise.allSettled([
      addOrderPaymentService(ownerId, storeId, { orderId, payments: [{ method: 'CASH', amount: 200 }] }),
      applyMpPaymentToOrderService({ storeId, mpSellerUserId: String(SELLER), mpPayment: payment }),
    ])

    expect(await stock()).toBe(8)
  })

  it('M4: cancelling while charging never leaves it cancelled and paid in the store', async () => {
    const orderId = await placeOrder()

    await Promise.allSettled([
      addOrderPaymentService(ownerId, storeId, { orderId, payments: [{ method: 'CASH', amount: 200 }] }),
      cancelOrderService({ orderId, cancelledByUserId: ownerId, stockReturnMode: 'NONE' }),
    ])

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    const cashPaid = await prisma.orderPayment.count({ where: { orderId, method: 'CASH', status: 'CAPTURED' } })
    expect(order.lifecycleStatus === 'CANCELLED' && cashPaid > 0).toBe(false)
  })

  it('M23: a Mercado Pago payment on a cancelled order is recorded with a note and no stock leaves', async () => {
    const orderId = await placeOrder({ paymentMethodId: mpMethodId })
    await mpPaymentRow(orderId, 200)
    await cancelOrderService({ orderId, cancelledByUserId: ownerId, stockReturnMode: 'NONE' })

    await applyMpPaymentToOrderService({ storeId, mpSellerUserId: String(SELLER), mpPayment: toMpPaymentData(approvedPayment(orderId, 200)) })

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { events: true } })
    expect(order.lifecycleStatus).toBe('CANCELLED')
    expect(order.paymentStatus).toBe('PAID')
    expect(getMpPaymentIssues(order.events).map((i) => i.code)).toEqual(['PAID_AFTER_CANCEL'])
    expect(await stock()).toBe(10)
  })
})

describe('the expiry job', () => {
  it('cancels only expired unpaid online orders past the margin', async () => {
    const expired = await placeOrder()
    const justExpired = await placeOrder()
    const valid = await placeOrder()
    await expireNow(expired, 10)
    await expireNow(justExpired, 1)

    const result = await expireReservationsService()

    const status = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id }, include: { cancellation: true } }))
    const cancelled = await status(expired)
    expect(cancelled.lifecycleStatus).toBe('CANCELLED')
    expect(cancelled.cancellation?.reasonCode).toBe(RESERVATION_EXPIRED_REASON)
    expect(cancelled.cancellation?.cancelledByUserId).toBeNull()
    expect((await status(justExpired)).lifecycleStatus).toBe('OPEN')
    expect((await status(valid)).lifecycleStatus).toBe('OPEN')
    expect(result.failed).toBe(0)
    expect((await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId: expired } })).status).toBe('RELEASED')
  })

  it('charges instead a Mercado Pago order that turns out paid', async () => {
    const orderId = await placeOrder({ paymentMethodId: mpMethodId })
    await mpPaymentRow(orderId, 200)
    approvedPayment(orderId, 200)
    await expireNow(orderId, 10)

    await expireReservationsService()

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(order.lifecycleStatus).not.toBe('CANCELLED')
    expect(order.paymentStatus).toBe('PAID')
  })

  it('never touches a POS seña', async () => {
    const orderId = await placeOrder()
    await prisma.order.update({ where: { id: orderId }, data: { channel: 'POS' } })
    await expireNow(orderId, 10)

    await expireReservationsService()

    expect((await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).lifecycleStatus).toBe('OPEN')
  })

  it('D7: never cancels an online order the buyer already took unpaid', async () => {
    const orderId = await placeOrder()
    const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({ where: { orderId } })
    await expireNow(orderId, 10)
    await updateOrderFulfillmentService({ orderId, fulfillmentId: fulfillment.id, pickupStatus: 'PICKED_UP', confirmUnpaidHandover: true, actorUserId: ownerId })

    await expireReservationsService()

    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
    expect(order.lifecycleStatus).toBe('OPEN')
    expect(await stock()).toBe(8)
  })

  it('D7: a handover between the job reading the order and cancelling it wins', async () => {
    const orderId = await placeOrder()
    await expireNow(orderId, 10)
    // Handed over after the job listed it: the reservation is still ACTIVE, the fulfillment completed
    await prisma.orderFulfillment.updateMany({ where: { orderId }, data: { status: 'COMPLETED', pickupStatus: 'PICKED_UP' } })

    const result = await cancelOrderService({
      orderId,
      cancelledByUserId: null,
      reasonCode: RESERVATION_EXPIRED_REASON,
      stockReturnMode: 'NONE',
      onlyIfReservationExpiredBefore: new Date(),
    })

    expect(result.lifecycleStatus).toBe('OPEN')
    expect(await prisma.orderCancellation.count({ where: { orderId } })).toBe(0)
  })
})

describe('the Mercado Pago link follows the reservation', () => {
  it('lasts until the reservation expires, and is refused (and hidden) once it did', async () => {
    const orderId = await placeOrder({ paymentMethodId: mpMethodId })
    const reservation = await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId } })

    const link = await getStorefrontMpPaymentLinkService(orderId, 'res-expiry-test')
    expect(link.expiresAt).toBe(reservation.expiresAt!.toISOString())
    expect((await getStorefrontOrderTrackingData(orderId, 'res-expiry-test'))?.canPayWithMercadoPago).toBe(true)

    await expireNow(orderId)

    expect(await rejectionOf(getStorefrontMpPaymentLinkService(orderId, 'res-expiry-test'))).toBe(GUEST_ORDER_ERROR_MESSAGES.MP_ORDER_EXPIRED)
    const tracking = await getStorefrontOrderTrackingData(orderId, 'res-expiry-test')
    expect(tracking?.canPayWithMercadoPago).toBe(false)
    expect(tracking?.reservationExpiresAt).toBeNull()
  })

  it('a cancelled-by-expiry order reads "Venció sin pago" on its page', async () => {
    const orderId = await placeOrder()
    await expireNow(orderId, 10)
    await expireReservationsService()

    expect((await getStorefrontOrderTrackingData(orderId, 'res-expiry-test'))?.expiredUnpaid).toBe(true)
  })
})

describe('"Extender reserva"', () => {
  it('adds the deadline on top of a valid reservation', async () => {
    const orderId = await placeOrder()
    const before = (await prisma.inventoryReservation.findFirstOrThrow({ where: { orderId } })).expiresAt!

    const until = await extendOrderReservationService(orderId, storeId, ownerId)

    expect(until.getTime() - before.getTime()).toBe(48 * 3600_000)
  })

  it('an expired one is extended only if the units are still there', async () => {
    const orderId = await placeOrder()
    await expireNow(orderId)
    await setStock(1)

    expect(await rejectionOf(extendOrderReservationService(orderId, storeId, ownerId))).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)

    await setStock(10)
    const until = await extendOrderReservationService(orderId, storeId, ownerId)
    expect(until.getTime()).toBeGreaterThan(Date.now())
    expect(await sumActiveReservedQuantity(prisma, variantId, branchId)).toBe(2)
  })
})

describe('limits against fake orders', () => {
  it('a 4th unpaid order with the same email is refused', async () => {
    const email = `same-buyer-${Date.now()}@example.com`
    for (let i = 0; i < 3; i++) await createStorefrontOrderService(null, { ...input(), customerEmail: email })

    const message = await rejectionOf(createStorefrontOrderService(null, { ...input(), customerEmail: email.toUpperCase() }))

    expect(message).toBe(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS)
  })

  it('the same IP: 15 unpaid open, and 10 per hour', async () => {
    await setStock(1000)
    const ipA = `ip-a-${Date.now()}`
    // Spread out in time (real buyers over hours, not all at once): backdate
    // each one right after creating it, so the per-hour limit below never
    // trips while creating these — only the pending-orders one is at play
    for (let i = 0; i < 15; i++) {
      const { orderId } = await createStorefrontOrderService(null, input(), { clientIpHash: ipA })
      await prisma.order.update({ where: { id: orderId }, data: { createdAt: new Date(Date.now() - 2 * 3600_000) } })
    }
    expect(await rejectionOf(createStorefrontOrderService(null, input(), { clientIpHash: ipA }))).toBe(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_PENDING_ORDERS_FROM_IP)

    const ipB = `ip-b-${Date.now()}`
    for (let i = 0; i < 10; i++) {
      const id = (await createStorefrontOrderService(null, input(), { clientIpHash: ipB })).orderId
      await prisma.order.update({ where: { id }, data: { paymentStatus: 'PAID', paidTotal: new Prisma.Decimal(200) } })
    }
    expect(await rejectionOf(createStorefrontOrderService(null, input(), { clientIpHash: ipB }))).toBe(GUEST_ORDER_ERROR_MESSAGES.TOO_MANY_ORDERS)
  })
})
