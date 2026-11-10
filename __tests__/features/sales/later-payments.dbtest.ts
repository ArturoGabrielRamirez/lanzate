/**
 * Later Payments — Integration Tests (point 13)
 *
 * Payments touched after the sale, from the order detail, against the dev DB:
 * - employees with the right permission can register, void and change payments
 *   (the services used to require the store owner). The permission itself is
 *   checked by each action with requireStoreAccessForAction (unchanged; it
 *   needs the Next request context, so it is not exercised here);
 * - changing the method works on COMPLETED sales and never touches stock or the
 *   order's lifecycle;
 * - registering or changing to a method follows the POS rules: enabled at the
 *   branch, fiado only when on, no overpaying except cash (kept as change);
 * - the "Últimas ventas" drawer shows the payments that stand;
 * - "Envíos/retiros sin pago" off is enforced by the server, not only the screen
 *   (M17): no "Pagar después" sale, no reservation without a seña, never a
 *   pre-order; an offline replay is recorded with a warning instead.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { getLastOrdersForDrawerData } from '@/features/sales/data/get-last-orders-for-drawer.data'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { changeOrderPaymentMethodService } from '@/features/sales/services/change-order-payment-method.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { voidOrderPaymentService } from '@/features/sales/services/void-order-payment.service'
import type { PosOrderInput } from '@/features/sales/types'
import { createStorefrontOrderService } from '@/features/storefront/orders/services/create-storefront-order.service'
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'later-payments-owner@example.com'
const CASHIER_EMAIL = 'later-payments-cashier@example.com'

let ownerId: string
let cashierId: string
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
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, CASHIER_EMAIL] } } })
}

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ variantId, productId, quantity: 1, price: 1000 }],
    payments: [{ method: 'CASH', amount: 1000 }],
    ...overrides,
  }
}

async function setCashier(permissions: { can_update_orders?: boolean; can_process_refunds?: boolean }) {
  await prisma.storeEmployee.update({
    where: { storeId_userId: { storeId, userId: cashierId } },
    data: { can_update_orders: false, can_process_refunds: false, ...permissions },
  })
}

async function capturedPayments(orderId: string) {
  return prisma.orderPayment.findMany({ where: { orderId, status: 'CAPTURED' }, orderBy: { createdAt: 'asc' } })
}

async function expectError(promise: Promise<unknown>, message: string) {
  try {
    await promise
  } catch (error) {
    expect((error as Error).message).toBe(message)
    return
  }
  throw new Error(`Expected ${message}`)
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'later-pay-owner', supabaseId: 'later-pay-owner' } })
  const cashier = await prisma.user.create({ data: { email: CASHIER_EMAIL, username: 'later-pay-cashier', supabaseId: 'later-pay-cashier' } })
  const store = await prisma.store.create({ data: { name: 'Pagos', subdomain: 'later-payments-test', ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: branch.id, method: 'CASH' },
      { branchId: branch.id, method: 'CARD' },
      { branchId: branch.id, method: 'TRANSFER', isEnabled: false },
      { branchId: branch.id, method: 'ACCOUNT' },
    ],
  })
  await prisma.storeEmployee.create({ data: { storeId: store.id, userId: cashier.id, role: 'EMPLOYEE' } })
  const product = await prisma.product.create({ data: { name: 'Remera', slug: 'remera-later-pay', storeId: store.id, status: 'ACTIVE', trackInventory: false } })
  const variant = await prisma.productVariant.create({ data: { sku: 'LATER-PAY-REMERA', price: 1000, productId: product.id, storeId: product.storeId } })

  ownerId = owner.id
  cashierId = cashier.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  variantId = variant.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, multiplePaymentsEnabled: true },
    update: { multiplePaymentsEnabled: true, fiadoEnabled: false, payLaterEnabled: true, reservationsEnabled: true },
  })
})

describe('employees with permission', () => {
  it('a cashier with "Editar órdenes" registers the payment of a "Pagar después" sale', async () => {
    await setCashier({ can_update_orders: true })
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))

    await requireStoreAccessForAction(storeId, cashierId, 'can_update_orders')
    const result = await addOrderPaymentService(cashierId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }] })

    expect(result.paymentStatus).toBe('PAID')
  })

  it('a cashier with "Procesar reembolsos" voids a payment', async () => {
    await setCashier({ can_process_refunds: true })
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 300 }] }))
    const [payment] = await capturedPayments(order.orderId)

    const result = await voidOrderPaymentService(cashierId, storeId, { orderId: order.orderId, paymentId: payment.id })

    expect(result.paymentStatus).toBe('UNPAID')
  })

  it('a payment of another store is not found, even for its owner', async () => {
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    await expectError(
      addOrderPaymentService(ownerId, 'another-store-id', { orderId: order.orderId, payments: [{ method: 'CASH', amount: 1000 }] }),
      ORDER_ERROR_MESSAGES.NOT_FOUND,
    )
  })
})

describe('changing the method', () => {
  it('works on a COMPLETED sale: the order stays completed and paid', async () => {
    await setCashier({ can_update_orders: true })
    const order = await createPosOrderService(ownerId, sale())
    expect(order.lifecycleStatus).toBe('COMPLETED')
    const [payment] = await capturedPayments(order.orderId)

    await changeOrderPaymentMethodService(cashierId, storeId, { orderId: order.orderId, paymentId: payment.id, newMethod: 'CARD' })

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })
    expect(saved).toMatchObject({ lifecycleStatus: 'COMPLETED', paymentStatus: 'PAID' })
    expect((await capturedPayments(order.orderId)).map((p) => [p.method, p.amount.toNumber()])).toEqual([['CARD', 1000]])
    const event = await prisma.orderEvent.findFirst({ where: { orderId: order.orderId, type: 'PAYMENT_METHOD_CHANGED' } })
    expect(event?.actorUserId).toBe(cashierId)
  })

  it('rejects a method turned off at the branch, and fiado while it is off', async () => {
    const order = await createPosOrderService(ownerId, sale())
    const [payment] = await capturedPayments(order.orderId)

    await expectError(
      changeOrderPaymentMethodService(ownerId, storeId, { orderId: order.orderId, paymentId: payment.id, newMethod: 'TRANSFER' }),
      ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED,
    )
    await expectError(
      changeOrderPaymentMethodService(ownerId, storeId, { orderId: order.orderId, paymentId: payment.id, newMethod: 'ACCOUNT' }),
      ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED,
    )
    expect((await capturedPayments(order.orderId))[0].method).toBe('CASH')
  })
})

describe('registering a payment follows the POS rules', () => {
  it('a card above the balance is rejected', async () => {
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    await expectError(
      addOrderPaymentService(ownerId, storeId, { orderId: order.orderId, payments: [{ method: 'CARD', amount: 1500 }] }),
      ORDER_ERROR_MESSAGES.PAYMENT_OVERPAID_NON_CASH,
    )
  })

  it('cash above the balance keeps the change apart: paidTotal equals the total', async () => {
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    await addOrderPaymentService(ownerId, storeId, { orderId: order.orderId, payments: [{ method: 'CASH', amount: 2000 }] })

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: order.orderId } })
    expect(saved.paidTotal.toNumber()).toBe(1000)
    const [payment] = await capturedPayments(order.orderId)
    expect(payment.metadata).toMatchObject({ tendered: 2000, change: 1000 })
  })

  it('a method turned off at the branch is rejected', async () => {
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    await expectError(
      addOrderPaymentService(ownerId, storeId, { orderId: order.orderId, payments: [{ method: 'TRANSFER', amount: 1000 }] }),
      ORDER_ERROR_MESSAGES.PAYMENT_METHOD_NOT_ENABLED,
    )
  })

  it('two card payments for the same balance at once: one goes in, the other is rejected', async () => {
    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    const pay = () => addOrderPaymentService(ownerId, storeId, { orderId: order.orderId, payments: [{ method: 'CARD', amount: 1000 }] })

    const results = await Promise.allSettled([pay(), pay()])

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(await capturedPayments(order.orderId)).toHaveLength(1)
  })
})

describe('"Últimas ventas" drawer', () => {
  it('shows the payments that stand: the changed method, and both methods of a mixed payment', async () => {
    const changed = await createPosOrderService(ownerId, sale())
    const [cash] = await capturedPayments(changed.orderId)
    await changeOrderPaymentMethodService(ownerId, storeId, { orderId: changed.orderId, paymentId: cash.id, newMethod: 'CARD' })
    const mixed = await createPosOrderService(ownerId, sale({ payments: [{ method: 'CASH', amount: 400 }, { method: 'CARD', amount: 600 }] }))

    const rows = await getLastOrdersForDrawerData(storeId)

    expect(rows.find((r) => r.id === changed.orderId)?.paymentMethods).toEqual(['CARD'])
    expect(rows.find((r) => r.id === mixed.orderId)?.paymentMethods).toEqual(['CASH', 'CARD'])
  })
})

describe('"Envíos/retiros sin pago" off (M17)', () => {
  async function turnPayLaterOff() {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { payLaterEnabled: false } })
  }

  function offline(overrides: Partial<PosOrderInput>): PosOrderInput {
    return sale({ ...overrides, offlineQueuedAt: new Date(Date.now() - 60_000).toISOString(), clientReferenceId: crypto.randomUUID() })
  }

  async function offlineWarnings(orderId: string) {
    const created = await prisma.orderEvent.findFirst({ where: { orderId, type: 'CREATED' } })
    const metadata = created?.metadata as { offline?: { warnings?: Array<{ code: string }> } } | null
    return (metadata?.offline?.warnings ?? []).map((w) => w.code)
  }

  it('rejects a "Pagar después" sale', async () => {
    await turnPayLaterOff()
    await expectError(createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] })), ORDER_ERROR_MESSAGES.PAY_LATER_NOT_ENABLED)
  })

  it('rejects a reservation without a seña, and takes one with a seña', async () => {
    await turnPayLaterOff()
    await expectError(
      createPosOrderService(ownerId, sale({ checkoutMode: 'RESERVED', payments: [] })),
      ORDER_ERROR_MESSAGES.RESERVATION_DEPOSIT_REQUIRED,
    )

    const order = await createPosOrderService(ownerId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 200 }] }))
    expect(order.paymentStatus).toBe('PARTIALLY_PAID')
  })

  it('a paid sale still goes through', async () => {
    await turnPayLaterOff()
    const order = await createPosOrderService(ownerId, sale())
    expect(order.paymentStatus).toBe('PAID')
  })

  it('rejects a pre-order even with "pagar después" on', async () => {
    await expectError(
      createPosOrderService(ownerId, sale({ checkoutMode: 'PREORDER', payments: [{ method: 'CASH', amount: 1000 }] })),
      ORDER_ERROR_MESSAGES.PREORDER_NOT_AVAILABLE,
    )
  })

  it('an offline replay is recorded with a warning instead of rejected', async () => {
    await turnPayLaterOff()
    const unpaid = await createPosOrderService(ownerId, offline({ checkoutMode: 'UNPAID', payments: [] }))
    const reserved = await createPosOrderService(ownerId, offline({ checkoutMode: 'RESERVED', payments: [] }))

    expect(await offlineWarnings(unpaid.orderId)).toContain('PAY_LATER_NOT_ENABLED')
    expect(await offlineWarnings(reserved.orderId)).toContain('RESERVATION_WITHOUT_DEPOSIT')
  })
})

describe('"Reservas" off (M17 resto)', () => {
  function offline(overrides: Partial<PosOrderInput>): PosOrderInput {
    return sale({ ...overrides, offlineQueuedAt: new Date(Date.now() - 60_000).toISOString(), clientReferenceId: crypto.randomUUID() })
  }

  it('rejects a reservation even with a seña', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { reservationsEnabled: false } })
    await expectError(
      createPosOrderService(ownerId, sale({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 200 }] })),
      ORDER_ERROR_MESSAGES.RESERVATIONS_NOT_ENABLED,
    )
  })

  it('rejects it without a seña too', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { reservationsEnabled: false } })
    await expectError(
      createPosOrderService(ownerId, sale({ checkoutMode: 'RESERVED', payments: [] })),
      ORDER_ERROR_MESSAGES.RESERVATIONS_NOT_ENABLED,
    )
  })

  it('does not affect "Pagar después" or a paid sale', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { reservationsEnabled: false } })
    const unpaid = await createPosOrderService(ownerId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    expect(unpaid.paymentStatus).toBe('UNPAID')
    const paid = await createPosOrderService(ownerId, sale())
    expect(paid.paymentStatus).toBe('PAID')
  })

  it('rejects it even on an offline replay: no way around it', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { reservationsEnabled: false } })
    await expectError(
      createPosOrderService(ownerId, offline({ checkoutMode: 'RESERVED', payments: [{ method: 'CASH', amount: 200 }] })),
      ORDER_ERROR_MESSAGES.RESERVATIONS_NOT_ENABLED,
    )
  })
})

describe('bug found while planning "Reservas": the storefront must never be gated by either setting', () => {
  function storefrontOrder(overrides: Partial<Parameters<typeof createStorefrontOrderService>[1]> = {}) {
    return createStorefrontOrderService(null, {
      storeId,
      branchId,
      items: [{ productId, variantId, quantity: 1 }],
      fulfillment: { type: 'PICKUP' },
      customerName: 'Comprador',
      customerEmail: `comprador-${crypto.randomUUID()}@example.com`,
      ...overrides,
    })
  }

  it('"Pagar después" off: a storefront order (RESERVED, no seña) still gets created', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { payLaterEnabled: false } })
    const order = await storefrontOrder()
    expect(order.paymentStatus).toBe('UNPAID')
  })

  it('"Reservas" off: a storefront order still gets created — it is not a cashier choosing to reserve', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { reservationsEnabled: false } })
    const order = await storefrontOrder()
    expect(order.paymentStatus).toBe('UNPAID')
  })

  it('both off at once: still works', async () => {
    await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { payLaterEnabled: false, reservationsEnabled: false } })
    const order = await storefrontOrder()
    expect(order.paymentStatus).toBe('UNPAID')
  })
})
