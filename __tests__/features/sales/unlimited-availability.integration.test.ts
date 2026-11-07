/**
 * "Stock ilimitado" has no ceiling — Integration Tests
 * (sales-full-audit-2026-10-28.md, bajo "el tope de 9999 del stock ilimitado";
 * plan: agent-os/audits/sales-bajo-unlimited-9999.md)
 *
 * computeAvailableQuantity returned 9999 for an unlimited variant, so a seña
 * (or a storefront order) of more than 9999 units of something that never runs
 * out was rejected as "out of stock", and an offline seña noted a false
 * STOCK_SHORT. It now returns Infinity.
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { getOfflineSaleInfo } from '@/features/sales/utils/offline-sale-info'
import { getAvailableQuantityData } from '@/features/storefront/orders/data/get-available-quantity.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'unlimited-availability-test@example.com'
const HOUR = 60 * 60 * 1000
const MANY = 10_000

let userId: string
let storeId: string
let branchId: string
let unlimited: { productId: string; variantId: string }
let counted: { productId: string; variantId: string }

async function cleanup() {
  const store = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store } }
  await prisma.notification.deleteMany({ where: { user: { email: OWNER_EMAIL } } })
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store } })
  await prisma.variantInventory.deleteMany({ where: { branch: { store } } })
  await prisma.productVariant.deleteMany({ where: { product: { store } } })
  await prisma.product.deleteMany({ where: { store } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store } })
  await prisma.branch.deleteMany({ where: { store } })
  await prisma.store.deleteMany({ where: store })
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

/** A seña of `quantity` units at $1 each; offline when `queuedAt` is given. */
function seña(product: { productId: string; variantId: string }, quantity: number, queuedAt?: Date) {
  const input: PosOrderInput = {
    storeId,
    branchId,
    items: [{ ...product, quantity, price: 1 }],
    checkoutMode: 'RESERVED',
    payments: [{ method: 'CASH', amount: 1 }],
    fulfillmentType: 'PICKUP',
    ...(queuedAt ? { offlineQueuedAt: queuedAt.toISOString(), clientReferenceId: crypto.randomUUID() } : {}),
  }
  return createPosOrderService(userId, input)
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'unlimited-availability', supabaseId: 'unlimited-availability' } })
  const store = await prisma.store.create({ data: { name: 'Unlimited Availability', subdomain: 'unlimited-availability-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  await prisma.storeCheckoutSettings.create({
    data: { storeId: store.id, payLaterEnabled: true, reservationsEnabled: true, multiplePaymentsEnabled: true },
  })

  // "Stock ilimitado" lives on the variant (sales-bajo-restock-untracked.md)
  const unlimitedProduct = await prisma.product.create({ data: { name: 'Bolsa', slug: 'bolsa-unlimited-availability', storeId: store.id, status: 'ACTIVE' } })
  const unlimitedVariant = await prisma.productVariant.create({
    data: { sku: 'UA-BOLSA', price: 1, productId: unlimitedProduct.id, trackInventory: false },
  })
  const countedProduct = await prisma.product.create({ data: { name: 'Taza', slug: 'taza-unlimited-availability', storeId: store.id, status: 'ACTIVE' } })
  const countedVariant = await prisma.productVariant.create({ data: { sku: 'UA-TAZA', price: 1, productId: countedProduct.id } })
  await prisma.variantInventory.create({ data: { variantId: countedVariant.id, branchId: branch.id, quantity: 5 } })

  userId = user.id
  storeId = store.id
  branchId = branch.id
  unlimited = { productId: unlimitedProduct.id, variantId: unlimitedVariant.id }
  counted = { productId: countedProduct.id, variantId: countedVariant.id }
})

afterAll(async () => {
  await cleanup()
})

describe('an unlimited variant has no ceiling', () => {
  it('its availability is Infinity, not 9999', async () => {
    expect(await getAvailableQuantityData(unlimited.variantId, branchId)).toBe(Number.POSITIVE_INFINITY)
  })

  it(`an online seña of ${MANY} units is created, with nothing reserved`, async () => {
    const order = await seña(unlimited, MANY)

    const items = await prisma.orderItem.findMany({ where: { orderId: order.orderId } })
    expect(items.map((item) => item.quantity)).toEqual([MANY])
    expect(await prisma.inventoryReservation.count({ where: { orderId: order.orderId } })).toBe(0)
  })

  it(`an offline seña of ${MANY} units notes no missing stock`, async () => {
    const order = await seña(unlimited, MANY, new Date(Date.now() - HOUR))

    const events = await prisma.orderEvent.findMany({ where: { orderId: order.orderId }, select: { type: true, metadata: true, createdAt: true } })
    const warnings = getOfflineSaleInfo(events)?.warnings ?? []
    expect(warnings.filter((w) => w.code === 'STOCK_SHORT')).toEqual([])
  })
})

describe('a counted variant keeps its real ceiling', () => {
  it('a seña of 6 with 5 in stock is still rejected', async () => {
    const error = await rejectionOf(seña(counted, 6))
    expect(error).toBe(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK)
  })
})
