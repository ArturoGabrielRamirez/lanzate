/**
 * Payment Surcharges — Integration Tests (point 14)
 *
 * The surcharge configured on a branch payment method ("+10% con tarjeta") is
 * really charged, the same way in every channel, against the dev DB:
 * - POS: each method surcharges what it covers; the order total and every
 *   payment record it; a card amount without its surcharge does not cover;
 * - storefront: the chosen method's surcharge goes into the order total (and
 *   the snapshot of the choice is kept); paying in person with another method
 *   recalculates it (decision 3); a surcharge that changed since the buyer saw
 *   it rejects the order (M22);
 * - later payments add their surcharge; voiding removes it; changing the method
 *   never changes amounts (decision 4);
 * - offline sales whose surcharge changed meanwhile leave a warning.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service'
import type { PosOrderInput } from '@/features/sales/types'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import type { CreateStorefrontOrderInput } from '@/features/storefront/orders/types/create-storefront-order.types'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'surcharges-test@example.com'

let userId: string
let storeId: string
let branchId: string
let productId: string
let variantId: string
let cardMethodId: string
let transferMethodId: string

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

function onlineOrder(paymentMethodId: string, overrides: Partial<CreateStorefrontOrderInput> = {}): CreateStorefrontOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 1 }],
    fulfillment: { type: 'PICKUP' },
    customerName: 'Comprador',
    customerEmail: 'comprador@example.com',
    paymentMethodId,
    ...overrides,
  }
}

async function orderMoney(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
  return { total: order.total.toNumber(), surchargeTotal: order.surchargeTotal.toNumber(), paymentStatus: order.paymentStatus }
}

async function captured(orderId: string) {
  const payments = await prisma.orderPayment.findMany({ where: { orderId, status: 'CAPTURED' }, orderBy: { createdAt: 'asc' } })
  return payments.map((p) => [p.method, p.amount.toNumber(), p.surchargeAmount.toNumber()])
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'surcharges', supabaseId: 'surcharges' } })
  const store = await prisma.store.create({ data: { name: 'Recargos', subdomain: 'surcharges-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  cardMethodId = (await prisma.branchPaymentMethod.create({
    data: { branchId: branch.id, method: 'CARD', surchargeType: 'PERCENTAGE', surchargeValue: 10 },
  })).id
  transferMethodId = (await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'TRANSFER' } })).id
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-surcharges', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'SURCHARGE-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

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
  await prisma.branchPaymentMethod.update({ where: { id: cardMethodId }, data: { surchargeValue: 10 } })
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, multiplePaymentsEnabled: true },
    update: { multiplePaymentsEnabled: true },
  })
})

describe('POS', () => {
  it('card at 10%: $1.100 charged, $100 of it is surcharge', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'CARD', amount: 1100 }]))

    expect(await orderMoney(result.orderId)).toEqual({ total: 1100, surchargeTotal: 100, paymentStatus: 'PAID' })
    expect(await captured(result.orderId)).toEqual([['CARD', 1100, 100]])
  })

  it('mixed: cash $400 + card $660 → total $1.060', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'CASH', amount: 400 }, { method: 'CARD', amount: 660 }]))

    expect(await orderMoney(result.orderId)).toEqual({ total: 1060, surchargeTotal: 60, paymentStatus: 'PAID' })
  })

  it('a card amount without its surcharge does not cover the sale', async () => {
    try {
      await createPosOrderService(userId, sale([{ method: 'CARD', amount: 1000 }]))
    } catch (error) {
      expect((error as Error).message).toBe(ORDER_ERROR_MESSAGES.PAYMENT_INSUFFICIENT)
      return
    }
    throw new Error('Expected PAYMENT_INSUFFICIENT')
  })

  it('offline: a surcharge that changed meanwhile leaves a warning', async () => {
    await prisma.branchPaymentMethod.update({ where: { id: cardMethodId }, data: { surchargeValue: 20 } })
    const result = await createPosOrderService(
      userId,
      sale([{ method: 'CARD', amount: 1100 }], { offlineQueuedAt: new Date().toISOString(), expectedSurchargeTotal: 100 }),
    )
    const events = await prisma.orderEvent.findMany({ where: { orderId: result.orderId } })
    expect(getOfflineSaleInfo(events)?.warnings).toContainEqual({ code: 'SURCHARGE_DIFFERENCE', expected: 100, charged: 183.33 })
  })
})

describe('storefront', () => {
  it('the chosen card adds its surcharge to the order and keeps the choice', async () => {
    const result = await createStorefrontOrderService(null, onlineOrder(cardMethodId))

    expect(result.total).toBe(1100)
    const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } })
    expect(order.surchargeTotal.toNumber()).toBe(100)
    expect(order.selectedPaymentMethod).toMatchObject({ branchPaymentMethodId: cardMethodId, method: 'CARD', surchargeType: 'PERCENTAGE', surchargeValue: 10 })
  })

  it('the surcharge the buyer saw matches: the order is created with it (M22)', async () => {
    // Another buyer: the store allows 3 unpaid orders per buyer, and this block already creates them
    const result = await createStorefrontOrderService(
      null,
      onlineOrder(cardMethodId, { customerEmail: 'surcharge-match@example.com', expectedTotal: 1000, expectedSurchargeTotal: 100 }),
    )
    expect(result.total).toBe(1100)
  })

  it('the surcharge changed since the buyer saw it: SURCHARGE_CHANGED and no order (M22)', async () => {
    const before = await prisma.order.count({ where: { storeId } })
    // The buyer saw the card at 0% (or the config went from 0% to 10% meanwhile)
    const error = await createStorefrontOrderService(null, onlineOrder(cardMethodId, { expectedSurchargeTotal: 0 })).then(
      () => null,
      (e: unknown) => e,
    )

    expect((error as Error | null)?.message).toBe(ORDER_ERROR_MESSAGES.SURCHARGE_CHANGED)
    expect(await prisma.order.count({ where: { storeId } })).toBe(before)
  })

  it('a buyer that saw a surcharge on a method that no longer has one is rejected too (M22)', async () => {
    const error = await createStorefrontOrderService(null, onlineOrder(transferMethodId, { expectedSurchargeTotal: 100 })).then(
      () => null,
      (e: unknown) => e,
    )
    expect((error as Error | null)?.message).toBe(ORDER_ERROR_MESSAGES.SURCHARGE_CHANGED)
  })

  it('a transfer has no surcharge', async () => {
    const result = await createStorefrontOrderService(null, onlineOrder(transferMethodId))
    expect(result.total).toBe(1000)
  })

  it('chose card, paid cash at the counter: the surcharge is recalculated to 0 (decision 3)', async () => {
    const result = await createStorefrontOrderService(null, onlineOrder(cardMethodId))
    await addOrderPaymentService(userId, storeId, { orderId: result.orderId, payments: [{ method: 'CASH', amount: 1000 }] })

    expect(await orderMoney(result.orderId)).toEqual({ total: 1000, surchargeTotal: 0, paymentStatus: 'PAID' })
  })

  it('chose transfer, paid with card at the counter: the card surcharge is added', async () => {
    const result = await createStorefrontOrderService(null, onlineOrder(transferMethodId))
    await addOrderPaymentService(userId, storeId, { orderId: result.orderId, payments: [{ method: 'CARD', amount: 1100 }] })

    expect(await orderMoney(result.orderId)).toEqual({ total: 1100, surchargeTotal: 100, paymentStatus: 'PAID' })
  })
})

describe('later payments', () => {
  it('a seña by card and the rest in cash: each payment keeps its own surcharge', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'CARD', amount: 330 }], { checkoutMode: 'RESERVED' }))
    expect(await orderMoney(result.orderId)).toEqual({ total: 1030, surchargeTotal: 30, paymentStatus: 'PARTIALLY_PAID' })

    await addOrderPaymentService(userId, storeId, { orderId: result.orderId, payments: [{ method: 'CASH', amount: 700 }] })
    expect(await orderMoney(result.orderId)).toEqual({ total: 1030, surchargeTotal: 30, paymentStatus: 'PAID' })
  })

  it('voiding a card payment removes its surcharge', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'CARD', amount: 330 }], { checkoutMode: 'RESERVED' }))
    const [payment] = await prisma.orderPayment.findMany({ where: { orderId: result.orderId } })

    await voidOrderPaymentService(userId, storeId, { orderId: result.orderId, paymentId: payment.id })

    expect(await orderMoney(result.orderId)).toEqual({ total: 1000, surchargeTotal: 0, paymentStatus: 'UNPAID' })
  })

  it('changing the method never changes amounts (decision 4)', async () => {
    const result = await createPosOrderService(userId, sale([{ method: 'CARD', amount: 1100 }]))
    const [payment] = await prisma.orderPayment.findMany({ where: { orderId: result.orderId } })

    await changeOrderPaymentMethodService(userId, storeId, { orderId: result.orderId, paymentId: payment.id, newMethod: 'CASH' })

    expect(await orderMoney(result.orderId)).toEqual({ total: 1100, surchargeTotal: 100, paymentStatus: 'PAID' })
    expect(await captured(result.orderId)).toEqual([['CASH', 1100, 100]])
  })
})
