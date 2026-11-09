/**
 * Custom "Otro" Payment Methods — Database Tests (sales-bajo-custom-method-surcharge.md)
 *
 * A custom method ("Ualá" at 10%, "Cheque" without surcharge) is charged and
 * saved on its own in every path that writes a payment:
 * - POS sale: its surcharge, its key and its name on the payment;
 * - a disabled custom method: rejected online, a warning offline (with the
 *   name the POS showed);
 * - offline with the surcharge changed meanwhile: SURCHARGE_DIFFERENCE;
 * - "Agregar pago" on a storefront order chosen with Ualá, paid with Cheque;
 * - "Cambiar medio" between two custom methods (same amount and surcharge);
 * - a deleted custom method: its payments keep their name.
 *
 * Runs only through `bun run test:db` with TEST_DATABASE_URL.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'custom-method-surcharge-test@example.com'
const UALA = 'uala-test-key'
const CHEQUE = 'cheque-test-key'

let userId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string
let ualaMethodId: string
let chequeMethodId: string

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
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

function sale(payments: PosOrderInput['payments'], overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return { storeId, branchId, items: [{ variantId, productId, quantity: 1, price: 1000 }], payments, ...overrides }
}

async function rejectionOf(promise: Promise<unknown>): Promise<Error | null> {
  try {
    await promise
    return null
  } catch (error) {
    return error as Error
  }
}

async function captured(orderId: string) {
  const payments = await prisma.orderPayment.findMany({ where: { orderId, status: 'CAPTURED' }, orderBy: { createdAt: 'asc' } })
  return payments.map((p) => ({
    method: p.method,
    customKey: p.customKey,
    methodLabel: p.methodLabel,
    amount: p.amount.toNumber(),
    surchargeAmount: p.surchargeAmount.toNumber(),
  }))
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'custom-method', supabaseId: 'custom-method' } })
  const store = await prisma.store.create({ data: { name: 'Medios propios', subdomain: 'custom-method-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  ualaMethodId = (await prisma.branchPaymentMethod.create({
    data: { branchId: branch.id, method: 'OTHER', customKey: UALA, label: 'Ualá', surchargeType: 'PERCENTAGE', surchargeValue: 10 },
  })).id
  chequeMethodId = (await prisma.branchPaymentMethod.create({
    data: { branchId: branch.id, method: 'OTHER', customKey: CHEQUE, label: 'Cheque' },
  })).id
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-custom-method', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'CUSTOM-METHOD-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  userId = user.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  // Every write filtered by this store's branch (a missing id would drop the filter)
  await prisma.branchPaymentMethod.updateMany({ where: { branchId, id: ualaMethodId }, data: { surchargeValue: 10, isEnabled: true } })
  await prisma.branchPaymentMethod.updateMany({ where: { branchId, id: chequeMethodId }, data: { surchargeValue: 0, isEnabled: true } })
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, multiplePaymentsEnabled: true },
    update: { multiplePaymentsEnabled: true },
  })
})

describe('POS sale', () => {
  it('Ualá at 10%: $1.100, with its key and its name on the payment', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'OTHER', customKey: UALA, customLabel: 'Ualá', amount: 1100 }]))

    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order.surchargeTotal.toNumber()).toBe(100)
    expect(await captured(result.orderId)).toEqual([
      { method: 'OTHER', customKey: UALA, methodLabel: 'Ualá', amount: 1100, surchargeAmount: 100 },
    ])
  })

  it('mixed: cash $400 + Ualá $660', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'CASH', amount: 400 }, { method: 'OTHER', customKey: UALA, amount: 660 }]))

    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order.total.toNumber()).toBe(1060)
  })

  it('a disabled custom method is rejected online', async () => {
    await prisma.branchPaymentMethod.updateMany({ where: { branchId, id: chequeMethodId }, data: { isEnabled: false } })
    const error = await rejectionOf(createPosOrderService(userId, sale([{ method: 'OTHER', customKey: CHEQUE, amount: 1000 }])))
    expect(error?.message).toBe(ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED)
  })

  it('offline with a disabled custom method: saved with the POS name and a warning', async () => {
    await prisma.branchPaymentMethod.updateMany({ where: { branchId, id: chequeMethodId }, data: { isEnabled: false } })
    const result = await createPosOrderService(
      userId,
      sale([{ method: 'OTHER', customKey: CHEQUE, customLabel: 'Cheque', amount: 1000 }], { offlineQueuedAt: new Date().toISOString() }),
    )

    expect((await captured(result.orderId))[0]).toMatchObject({ customKey: CHEQUE, methodLabel: 'Cheque' })
    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getOfflineSaleInfo(events)?.warnings).toContainEqual({ code: 'METHOD_NOT_ENABLED', method: 'Cheque' })
  })

  it('offline with the surcharge changed meanwhile: SURCHARGE_DIFFERENCE', async () => {
    await prisma.branchPaymentMethod.updateMany({ where: { branchId, id: chequeMethodId }, data: { surchargeValue: 5 } })
    const result = await createPosOrderService(
      userId,
      sale([{ method: 'OTHER', customKey: CHEQUE, amount: 1000 }], { offlineQueuedAt: new Date().toISOString(), expectedSurchargeTotal: 0 }),
    )

    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getOfflineSaleInfo(events)?.warnings.some((w) => w.code === 'SURCHARGE_DIFFERENCE')).toBe(true)
  })
})

describe('later payments', () => {
  it('a storefront order chosen with Ualá, paid in person with Cheque: Cheque surcharge (none)', async () => {
    const result = await createStorefrontOrderService(null, {
      storeId,
      branchId,
      items: [{ variantId, productId, quantity: 1 }],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: 'comprador@example.com',
      paymentMethodId: ualaMethodId,
    })
    expect((await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })).surchargeTotal.toNumber()).toBe(100)

    await addOrderPaymentService(userId, storeId, { orderId: result.orderId, payments: [{ method: 'OTHER', customKey: CHEQUE, amount: 1000 }] })

    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order.surchargeTotal.toNumber()).toBe(0)
    expect(order.paymentStatus).toBe('PAID')
    expect((await captured(result.orderId))[0]).toMatchObject({ customKey: CHEQUE, methodLabel: 'Cheque' })
  })

  it('"Cambiar medio" from Ualá to Cheque keeps amount and surcharge, and names both in the event', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'OTHER', customKey: UALA, amount: 1100 }]))
    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: result.orderId, status: 'CAPTURED' } })

    await changeOrderPaymentMethodService(userId, storeId, {
      orderId: result.orderId,
      paymentId: payment.id,
      newMethod: 'OTHER',
      newCustomKey: CHEQUE,
    })

    expect(await captured(result.orderId)).toEqual([
      { method: 'OTHER', customKey: CHEQUE, methodLabel: 'Cheque', amount: 1100, surchargeAmount: 100 },
    ])
    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId: result.orderId, type: 'PAYMENT_METHOD_CHANGED' } })
    expect(event.from).toMatchObject({ method: 'OTHER', label: 'Ualá' })
    expect(event.to).toMatchObject({ method: 'OTHER', label: 'Cheque' })
  })

  it('a deleted custom method: its payments keep their name', async () => {
    const extraKey = 'deleted-test-key'
    const extra = await prisma.branchPaymentMethod.create({
      data: { branchId, method: 'OTHER', customKey: extraKey, label: 'Cuenta DNI' },
    })
    const result = await createPosOrderService(userId, sale([{ method: 'OTHER', customKey: extraKey, amount: 1000 }]))
    await prisma.branchPaymentMethod.deleteMany({ where: { branchId, id: extra.id } })

    expect((await captured(result.orderId))[0]).toMatchObject({ customKey: extraKey, methodLabel: 'Cuenta DNI' })
  })
})
