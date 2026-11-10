/**
 * Refunds pick lines and units — Integration Tests (sales-full-audit-2026-10-28.md, A1)
 *
 * A refund used to put the WHOLE sale back into stock (RESTOCK_ALL), even when
 * the customer returned one product. Now it records which lines and how many
 * units came back (OrderRefundItem), restocks only those, and never lets the
 * same unit be returned twice — across several refunds, refunds made before
 * the table existed, and two refunds at the same time.
 *
 * Against the real dev DB, with real POS sales (so SALE_DEDUCT movements and
 * stock are the real ones). Only the `mercadopago` module is replaced.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, mock, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

process.env.MP_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

let mpRefundCalls = 0
mock.module('mercadopago', () => ({
  PaymentRefund: class {
    async create() {
      mpRefundCalls += 1
      return { id: 900000 + mpRefundCalls }
    }
  },
  MercadoPagoConfig: class {
    constructor(_opts: unknown) {}
  },
}))

import { processMpRefundService } from '@/features/marketplace/services/process-mp-refund.service'
import { encryptToken } from '@/features/marketplace/utils/token-encryption'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { assignOrderRefundItemsService } from '@/features/sales/services/assign-order-refund-items.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { isPanelRefundAwaitingItems } from '@/features/sales/utils/panel-refunds'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'refund-items-test@example.com'

let userId: string
let storeId: string
let branchId: string
let remera: { productId: string; variantId: string }
let pantalon: { productId: string; variantId: string }
let servicio: { productId: string; variantId: string }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.storeMercadoPagoConnection.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

/** Awaits a call and returns its error message, or null. Never use expect().rejects here (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

async function stockOf(variantId: string) {
  const row = await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } })
  return row?.quantity ?? 0
}

async function setStock(variantId: string, quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

/** A paid POS sale: 3 remeras ($100 each) + 1 pantalón ($250) [+ 1 servicio without stock]. */
async function sellBasket({ withServicio = false } = {}) {
  await setStock(remera.variantId, 10)
  await setStock(pantalon.variantId, 10)
  const items = [
    { ...remera, quantity: 3, price: 100 },
    { ...pantalon, quantity: 1, price: 250 },
    ...(withServicio ? [{ ...servicio, quantity: 1, price: 50 }] : []),
  ]
  const total = items.reduce((sum, item) => sum + item.quantity * item.price, 0)
  const sale = await createPosOrderService(userId, {
    storeId,
    branchId,
    items,
    payments: [{ method: 'CASH', amount: total }],
  })
  const orderItems = await prisma.orderItem.findMany({ where: { orderId: sale.orderId } })
  const lineOf = (variantId: string) => orderItems.find((item) => item.variantId === variantId)!.id
  return {
    orderId: sale.orderId,
    remeraLine: lineOf(remera.variantId),
    pantalonLine: lineOf(pantalon.variantId),
    servicioLine: withServicio ? lineOf(servicio.variantId) : '',
  }
}

function refund(orderId: string, amount: number, items: { orderItemId: string; quantity: number }[], returnToStock = true) {
  return createOrderRefundService({ orderId, amount: new Prisma.Decimal(amount), actorUserId: userId, items, returnToStock })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'refund-items', supabaseId: 'refund-items' } })
  const store = await prisma.store.create({ data: { name: 'Refund Items', subdomain: 'refund-items-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  await prisma.storeMercadoPagoConnection.create({
    data: { storeId: store.id, status: 'CONNECTED', accessTokenEncrypted: encryptToken('fake-access-token') },
  })

  const createProduct = async (name: string, sku: string, price: number, trackInventory = true) => {
    const product = await prisma.product.create({
      data: { status: 'ACTIVE', name, slug: `${sku.toLowerCase()}-refund-items`, storeId: store.id, trackInventory },
    })
    const variant = await prisma.productVariant.create({ data: { sku, price, productId: product.id, storeId: product.storeId, trackInventory } })
    return { productId: product.id, variantId: variant.id }
  }

  userId = user.id
  storeId = store.id
  branchId = branch.id
  remera = await createProduct('Remera', 'RI-REMERA', 100)
  pantalon = await createProduct('Pantalón', 'RI-PANTALON', 250)
  servicio = await createProduct('Servicio', 'RI-SERVICIO', 50, false)
})

afterAll(async () => {
  await cleanup()
})

beforeEach(() => {
  mpRefundCalls = 0
})

describe('createOrderRefundService — picked lines and units', () => {
  it('returns one unit of one line: only that unit goes back to stock', async () => {
    const sale = await sellBasket()
    expect(await stockOf(remera.variantId)).toBe(7)
    expect(await stockOf(pantalon.variantId)).toBe(9)

    const result = await refund(sale.orderId, 100, [{ orderItemId: sale.remeraLine, quantity: 1 }])

    expect(await stockOf(remera.variantId)).toBe(8)
    expect(await stockOf(pantalon.variantId)).toBe(9)
    const items = await prisma.orderRefundItem.findMany({ where: { orderRefundId: result.refund.id } })
    expect(items).toHaveLength(1)
    expect(items[0].quantity).toBe(1)
    expect(items[0].amount.toNumber()).toBe(100)
    expect(items[0].returnToStock).toBe(true)
  })

  it('returns the rest of a line in a later visit, and refuses going past what was bought', async () => {
    const sale = await sellBasket()
    await refund(sale.orderId, 100, [{ orderItemId: sale.remeraLine, quantity: 1 }])
    await refund(sale.orderId, 200, [{ orderItemId: sale.remeraLine, quantity: 2 }])
    expect(await stockOf(remera.variantId)).toBe(10)

    expect(await rejectionOf(refund(sale.orderId, 50, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED,
    )
    // The rejected refund left nothing behind
    expect(await prisma.orderRefund.count({ where: { orderId: sale.orderId } })).toBe(2)
  })

  it('records a return that does not go back to stock (damaged), and still counts it as returned', async () => {
    const sale = await sellBasket({ withServicio: true })
    const result = await refund(sale.orderId, 300, [
      { orderItemId: sale.pantalonLine, quantity: 1 },
      { orderItemId: sale.servicioLine, quantity: 1 },
    ], false)

    expect(await stockOf(pantalon.variantId)).toBe(9)
    const items = await prisma.orderRefundItem.findMany({ where: { orderRefundId: result.refund.id } })
    expect(items.map((i) => i.returnToStock)).toEqual([false, false])
    expect(await prisma.inventoryMovement.count({ where: { orderRefundId: result.refund.id } })).toBe(0)

    expect(await rejectionOf(refund(sale.orderId, 10, [{ orderItemId: sale.pantalonLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED,
    )
  })

  it('a product without stock control is recorded as returned but never restocked', async () => {
    const sale = await sellBasket({ withServicio: true })
    const result = await refund(sale.orderId, 50, [{ orderItemId: sale.servicioLine, quantity: 1 }])
    expect(await prisma.orderRefundItem.count({ where: { orderRefundId: result.refund.id } })).toBe(1)
    expect(await prisma.inventoryMovement.count({ where: { orderRefundId: result.refund.id } })).toBe(0)
  })

  it('a money-only refund restocks nothing even with returnToStock on', async () => {
    const sale = await sellBasket()
    const result = await refund(sale.orderId, 30, [])
    expect(await stockOf(remera.variantId)).toBe(7)
    expect(await prisma.orderRefundItem.count({ where: { orderRefundId: result.refund.id } })).toBe(0)
  })

  it('rejects a line from another sale, a zero quantity and a repeated line', async () => {
    const sale = await sellBasket()
    const other = await sellBasket()

    expect(await rejectionOf(refund(sale.orderId, 10, [{ orderItemId: other.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEM_NOT_IN_ORDER,
    )
    expect(await rejectionOf(refund(sale.orderId, 10, [{ orderItemId: sale.remeraLine, quantity: 0 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEMS_INVALID,
    )
    expect(
      await rejectionOf(refund(sale.orderId, 10, [
        { orderItemId: sale.remeraLine, quantity: 1 },
        { orderItemId: sale.remeraLine, quantity: 1 },
      ])),
    ).toBe(ORDER_ERROR_MESSAGES.REFUND_ITEMS_INVALID)
    expect(await prisma.orderRefund.count({ where: { orderId: sale.orderId } })).toBe(0)
  })

  it('a line returned before refunds recorded their lines (only a RETURN_RESTOCK movement) cannot be returned again', async () => {
    const sale = await sellBasket()
    const result = await refund(sale.orderId, 300, [{ orderItemId: sale.remeraLine, quantity: 3 }])
    // What an old refund looks like: the movements, no OrderRefundItem rows
    await prisma.orderRefundItem.deleteMany({ where: { orderRefundId: result.refund.id } })

    expect(await rejectionOf(refund(sale.orderId, 100, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED,
    )
    // The pantalón line was never returned, so it still can be
    await refund(sale.orderId, 250, [{ orderItemId: sale.pantalonLine, quantity: 1 }])
  })

  it('two simultaneous refunds of the last unit: only one gets it', async () => {
    const sale = await sellBasket()
    await refund(sale.orderId, 250, [{ orderItemId: sale.remeraLine, quantity: 2 }])

    const results = await Promise.allSettled([
      refund(sale.orderId, 100, [{ orderItemId: sale.remeraLine, quantity: 1 }]),
      refund(sale.orderId, 100, [{ orderItemId: sale.remeraLine, quantity: 1 }]),
    ])
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED)
    expect(await stockOf(remera.variantId)).toBe(10)
  })
})

describe('processMpRefundService — picked lines', () => {
  /** The sale's cash payment turned into a captured MercadoPago one (the sale path isn't under test). */
  async function asMercadoPagoSale(orderId: string) {
    await prisma.orderPayment.updateMany({
      where: { orderId },
      data: { method: 'MERCADOPAGO', provider: 'MERCADOPAGO', mpPaymentId: `refund-items-${orderId}` },
    })
  }

  it('refunds the whole payment but restocks only the picked units', async () => {
    const sale = await sellBasket()
    await asMercadoPagoSale(sale.orderId)

    await processMpRefundService(sale.orderId, storeId, {
      items: [{ orderItemId: sale.pantalonLine, quantity: 1 }],
      returnToStock: true,
      actorUserId: userId,
    })

    expect(mpRefundCalls).toBe(1)
    expect(await stockOf(pantalon.variantId)).toBe(10)
    expect(await stockOf(remera.variantId)).toBe(7)
    const [mpRefund] = await prisma.orderRefund.findMany({ where: { orderId: sale.orderId }, include: { items: true } })
    expect(mpRefund.amount.toNumber()).toBe(550)
    expect(mpRefund.items.map((i) => [i.orderItemId, i.quantity])).toEqual([[sale.pantalonLine, 1]])
  })

  it('a bad selection fails before asking MercadoPago for the money', async () => {
    const sale = await sellBasket()
    await asMercadoPagoSale(sale.orderId)

    const error = await rejectionOf(
      processMpRefundService(sale.orderId, storeId, {
        items: [{ orderItemId: sale.remeraLine, quantity: 4 }],
        returnToStock: true,
        actorUserId: userId,
      }),
    )
    expect(error).toBe(ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED)
    expect(mpRefundCalls).toBe(0)
    expect(await prisma.orderRefund.count({ where: { orderId: sale.orderId } })).toBe(0)
  })
})

describe('assignOrderRefundItemsService — products of a refund made in the MP panel (A1-MP, phase 3)', () => {
  /** A sale paid by MercadoPago with a refund the webhook recorded from the panel (money only). */
  async function saleWithPanelRefund(amount: number) {
    const sale = await sellBasket()
    await prisma.orderPayment.updateMany({
      where: { orderId: sale.orderId },
      data: { method: 'MERCADOPAGO', provider: 'MERCADOPAGO', mpPaymentId: `panel-refund-${sale.orderId}` },
    })
    const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId: sale.orderId } })
    const panelRefund = await prisma.orderRefund.create({
      data: {
        orderId: sale.orderId,
        orderPaymentId: payment.id,
        amount: new Prisma.Decimal(amount),
        status: 'SUCCEEDED',
        processedAt: new Date(),
        reason: 'MercadoPago refund (reported via webhook)',
        metadata: { source: 'mp_webhook' },
      },
    })
    return { ...sale, refundId: panelRefund.id }
  }

  function assign(orderId: string, orderRefundId: string, items: { orderItemId: string; quantity: number }[], returnToStock = true) {
    return assignOrderRefundItemsService({ orderId, orderRefundId, actorUserId: userId, items, returnToStock })
  }

  it('marks the lines that came back and restocks only them, without recording money again', async () => {
    const sale = await saleWithPanelRefund(250)

    await assign(sale.orderId, sale.refundId, [{ orderItemId: sale.pantalonLine, quantity: 1 }])

    expect(await stockOf(pantalon.variantId)).toBe(10)
    expect(await stockOf(remera.variantId)).toBe(7)
    const refunds = await prisma.orderRefund.findMany({ where: { orderId: sale.orderId }, include: { items: true } })
    expect(refunds).toHaveLength(1)
    expect(refunds[0].amount.toNumber()).toBe(250)
    expect(refunds[0].items.map((i) => [i.orderItemId, i.quantity, i.returnToStock])).toEqual([[sale.pantalonLine, 1, true]])
    expect(isPanelRefundAwaitingItems(refunds[0], refunds[0].items.length)).toBe(false)
  })

  it('can only be done once', async () => {
    const sale = await saleWithPanelRefund(100)
    await assign(sale.orderId, sale.refundId, [{ orderItemId: sale.remeraLine, quantity: 1 }])

    expect(await rejectionOf(assign(sale.orderId, sale.refundId, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEMS_ALREADY_ASSIGNED,
    )
    expect(await stockOf(remera.variantId)).toBe(8)
  })

  it('"nothing came back" closes the question without touching stock', async () => {
    const sale = await saleWithPanelRefund(100)
    await assign(sale.orderId, sale.refundId, [])

    const refund = await prisma.orderRefund.findUniqueOrThrow({ where: { id: sale.refundId } })
    expect(isPanelRefundAwaitingItems(refund, 0)).toBe(false)
    expect(await stockOf(remera.variantId)).toBe(7)
    expect(await rejectionOf(assign(sale.orderId, sale.refundId, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEMS_ALREADY_ASSIGNED,
    )
  })

  it('never returns more units than are left, counting earlier refunds', async () => {
    const sale = await saleWithPanelRefund(100)
    await refund(sale.orderId, 300, [{ orderItemId: sale.remeraLine, quantity: 3 }])

    expect(await rejectionOf(assign(sale.orderId, sale.refundId, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_ITEM_QUANTITY_EXCEEDED,
    )
    expect(await prisma.orderRefundItem.count({ where: { orderRefundId: sale.refundId } })).toBe(0)
  })

  it('refuses a refund recorded by hand, or one of another sale', async () => {
    const sale = await sellBasket()
    const manual = await refund(sale.orderId, 50, [])
    const other = await saleWithPanelRefund(100)

    expect(await rejectionOf(assign(sale.orderId, manual.refund.id, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_NOT_ASSIGNABLE,
    )
    expect(await rejectionOf(assign(sale.orderId, other.refundId, [{ orderItemId: sale.remeraLine, quantity: 1 }]))).toBe(
      ORDER_ERROR_MESSAGES.REFUND_NOT_ASSIGNABLE,
    )
  })
})
