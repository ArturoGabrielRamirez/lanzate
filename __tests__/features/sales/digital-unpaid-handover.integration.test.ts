/**
 * Handing over a digital product that isn't charged — Integration Tests
 * (sales-d9-digital-unpaid-handover.md, audit D9)
 *
 * D7 made "Envíos/retiros sin pago" decide whether a pickup or a delivery can
 * leave uncharged — but "Hacer disponible" (PENDING → AVAILABLE) on a digital
 * fulfillment never went through that check at all: `handsOver` only covered
 * IN_TRANSIT, PICKED_UP and DELIVERED. Now AVAILABLE is handed over too, same
 * rule, same `payLaterEnabled` setting — and, since M29 resto (opción b),
 * AVAILABLE is itself the fulfillment's terminal step (status COMPLETED).
 * "Revocar acceso" (AVAILABLE/DELIVERED → REVOKED) is not a handover and
 * doesn't go through this service at all anymore — it never asks about
 * payment, and lives in revokeDigitalAccessService
 * (sales-m29-digital-revoke-completion.md).
 *
 * Against the real dev DB, with orders and fulfillments created directly
 * (digital fulfillments carry no stock, so none of the product/variant setup
 * `unpaid-handover.integration.test.ts` needs applies here).
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { revokeDigitalAccessService } from '@/features/sales/services/revoke-digital-access.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import type { UpdateOrderFulfillmentActionInput } from '@/features/sales/types/order-management.types'
import { prisma } from '@/lib/prisma'

import type { DigitalStatus, FulfillmentStatus, OrderPaymentStatus } from '@prisma/client'

const OWNER_EMAIL = 'digital-unpaid-handover-test@example.com'

let userId: string
let storeId: string
let branchId: string
let saleNumber = 0

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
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

async function setPayLater(payLaterEnabled: boolean) {
  await prisma.storeCheckoutSettings.update({ where: { storeId }, data: { payLaterEnabled } })
}

/** A digital-only order with one fulfillment in the given state. */
async function orderWith(
  fulfillment: { status: FulfillmentStatus; digitalStatus?: DigitalStatus },
  order: { paymentStatus?: OrderPaymentStatus; total?: number; paidTotal?: number } = {},
) {
  const created = await prisma.order.create({
    data: {
      storeId,
      branchId,
      channel: 'STOREFRONT',
      saleNumber: ++saleNumber,
      subtotal: order.total ?? 100,
      total: order.total ?? 100,
      paidTotal: order.paidTotal ?? 0,
      paymentStatus: order.paymentStatus ?? 'UNPAID',
      fulfillments: { create: { branchId, type: 'DIGITAL', ...fulfillment } },
    },
    include: { fulfillments: true },
  })
  return { orderId: created.id, fulfillmentId: created.fulfillments[0].id }
}

function move(sale: { orderId: string; fulfillmentId: string }, step: Omit<UpdateOrderFulfillmentActionInput, 'fulfillmentId'>) {
  return updateOrderFulfillmentService({ ...sale, ...step, actorUserId: userId })
}

const fulfillmentOf = (fulfillmentId: string) => prisma.orderFulfillment.findUniqueOrThrow({ where: { id: fulfillmentId } })
const orderOf = (orderId: string) => prisma.order.findUniqueOrThrow({ where: { id: orderId } })

async function unpaidHandoverNotes(orderId: string) {
  const events = await prisma.orderEvent.findMany({ where: { orderId, type: 'NOTE_ADDED' } })
  return events
    .map((event) => event.metadata as Record<string, unknown> | null)
    .filter((metadata): metadata is Record<string, unknown> => !!metadata && metadata.unpaidHandover === true)
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'digital-unpaid-handover', supabaseId: 'digital-unpaid-handover' } })
  const store = await prisma.store.create({ data: { name: 'Digital Unpaid Handover', subdomain: 'digital-unpaid-handover-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.storeCheckoutSettings.create({ data: { storeId: store.id, payLaterEnabled: true } })
  userId = user.id
  storeId = store.id
  branchId = branch.id
})

afterAll(async () => {
  await cleanup()
})

describe('payLaterEnabled off', () => {
  it('rejects "make available" on an unpaid digital order', async () => {
    await setPayLater(false)
    const sale = await orderWith({ status: 'PENDING', digitalStatus: 'PENDING' }, { total: 100, paidTotal: 0 })

    const error = await rejectionOf(move(sale, { digitalStatus: 'AVAILABLE' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_NOT_ALLOWED)
    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    expect(fulfillment.status).toBe('PENDING')
    expect(fulfillment.digitalStatus).toBe('PENDING')
  })
})

describe('payLaterEnabled on', () => {
  it('asks to confirm before making an unpaid digital order available', async () => {
    await setPayLater(true)
    const sale = await orderWith({ status: 'PENDING', digitalStatus: 'PENDING' }, { total: 100, paidTotal: 0 })

    const error = await rejectionOf(move(sale, { digitalStatus: 'AVAILABLE' }))

    expect(error).toBe(ORDER_ERROR_MESSAGES.UNPAID_HANDOVER_CONFIRMATION_REQUIRED)
    expect((await fulfillmentOf(sale.fulfillmentId)).digitalStatus).toBe('PENDING')
  })

  it('confirming makes it available and leaves the unpaid-handover note', async () => {
    await setPayLater(true)
    const sale = await orderWith({ status: 'PENDING', digitalStatus: 'PENDING' }, { total: 100, paidTotal: 0 })

    await move(sale, { digitalStatus: 'AVAILABLE', confirmUnpaidHandover: true })

    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    // AVAILABLE is itself the terminal step now (M29 resto, opción b) — not IN_PROGRESS
    expect(fulfillment.status).toBe('COMPLETED')
    expect(fulfillment.digitalStatus).toBe('AVAILABLE')
    const notes = await unpaidHandoverNotes(sale.orderId)
    expect(notes).toHaveLength(1)
    expect(notes[0].amountDue).toBe(100)
    expect(notes[0].step).toBe('AVAILABLE')
  })
})

describe('a charged order', () => {
  it('makes a digital product available without asking anything', async () => {
    await setPayLater(false)
    const sale = await orderWith({ status: 'PENDING', digitalStatus: 'PENDING' }, { paymentStatus: 'PAID', total: 100, paidTotal: 100 })

    await move(sale, { digitalStatus: 'AVAILABLE' })

    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    // AVAILABLE is itself the terminal step now (M29 resto, opción b) — not IN_PROGRESS
    expect(fulfillment.status).toBe('COMPLETED')
    expect(fulfillment.digitalStatus).toBe('AVAILABLE')
    expect(await unpaidHandoverNotes(sale.orderId)).toHaveLength(0)
  })
})

describe('revoking access', () => {
  // M29 resto (opción b): revoking is no longer a step of updateOrderFulfillmentService
  // — making it available is itself the terminal step, so the fulfillment here
  // is already COMPLETED (not IN_PROGRESS), and revoking goes through
  // revokeDigitalAccessService instead (sales-m29-digital-revoke-completion.md).
  it('never asks about payment, even on an unpaid order with the setting off', async () => {
    await setPayLater(false)
    const sale = await orderWith({ status: 'COMPLETED', digitalStatus: 'AVAILABLE' }, { total: 100, paidTotal: 0 })

    await revokeDigitalAccessService({ ...sale, actorUserId: userId })

    const fulfillment = await fulfillmentOf(sale.fulfillmentId)
    expect(fulfillment.status).toBe('CANCELLED')
    expect(fulfillment.digitalStatus).toBe('REVOKED')
    expect(await unpaidHandoverNotes(sale.orderId)).toHaveLength(0)
    // The order itself is untouched by the unpaid-handover rule either way.
    expect((await orderOf(sale.orderId)).paymentStatus).toBe('UNPAID')
  })
})
