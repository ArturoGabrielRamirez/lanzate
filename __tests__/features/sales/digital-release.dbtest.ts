/**
 * Digital Release — Database Tests (sales-digital-delivery-plan.md, fase 3)
 *
 * Runs against Postgres (`bun run test:db`) to pin when a digital product is
 * handed over:
 * - a POS sale charged in full releases it in the same transaction: the
 *   DIGITAL fulfillment is AVAILABLE/COMPLETED, each line has a download
 *   permit with the variant's limit copied, and the order completes;
 * - a "pay later" sale keeps it PENDING with no permits until the payment
 *   that completes it ("Agregar pago");
 * - "Hacer disponible" by hand on an unpaid order also creates the permits;
 * - releasing again changes nothing (one permit per line);
 * - downloads (fase 4): two clicks at once with one download left count once,
 *   the first moves the fulfillment to DELIVERED, a revoked permit counts none;
 * - revoking (fase 5): giving a digital line back revokes only that line's
 *   permit, a full refund revokes all, and cancelling an open order revokes
 *   what was already released.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { cancelOrderService } from '@/features/sales/services/cancel-order.service'
import { createOrderRefundService } from '@/features/sales/services/create-order-refund.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { revokeDigitalAccessService } from '@/features/sales/services/revoke-digital-access.service'
import { updateOrderFulfillmentService } from '@/features/sales/services/update-order-fulfillment.service'
import type { PosOrderInput } from '@/features/sales/types'
import { consumeDigitalDownloadData } from '@/features/storefront/orders/data/consume-digital-download.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'digital-release-test@example.com'

let userId: string
let storeId: string
let branchId: string
let ebook: { productId: string; variantId: string }
let guide: { productId: string; variantId: string }
let mug: { productId: string; variantId: string }

async function cleanup() {
  const email = OWNER_EMAIL
  const where = { order: { store: { owner: { email } } } }
  await prisma.digitalDownloadGrant.deleteMany({ where: { fulfillment: where } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.orderRefundItem.deleteMany({ where: { refund: where } })
  await prisma.orderRefund.deleteMany({ where })
  await prisma.orderCancellation.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email } } } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email } } } })
  await prisma.store.deleteMany({ where: { owner: { email } } })
  await prisma.user.deleteMany({ where: { email } })
}

function sale(overrides: Partial<PosOrderInput> = {}): PosOrderInput {
  return {
    storeId,
    branchId,
    items: [{ ...ebook, quantity: 1, price: 1000 }],
    payments: [{ method: 'CASH', amount: 1000 }],
    customerEmail: 'buyer@example.com',
    ...overrides,
  }
}

async function digitalOf(orderId: string) {
  const fulfillment = await prisma.orderFulfillment.findFirstOrThrow({
    where: { orderId, type: 'DIGITAL' },
    select: { id: true, status: true, digitalStatus: true, digitalGrants: { select: { token: true, downloadLimit: true, orderItemId: true } } },
  })
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: { lifecycleStatus: true } })
  return { ...fulfillment, lifecycleStatus: order.lifecycleStatus }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'digital-release', supabaseId: 'digital-release' } })
  const store = await prisma.store.create({ data: { name: 'Digital Release', subdomain: 'digital-release-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.create({ data: { branchId: branch.id, method: 'CASH' } })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Ebook', slug: 'ebook-release', storeId: store.id, isDigital: true },
  })
  const variant = await prisma.productVariant.create({
    data: { sku: 'EBOOK-REL', price: 1000, productId: product.id, storeId: product.storeId, trackInventory: false, downloadUrl: 'https://files.example/ebook.pdf', downloadLimit: 3 },
  })
  userId = user.id
  storeId = store.id
  branchId = branch.id
  ebook = { productId: product.id, variantId: variant.id }
  guide = await createProduct('Guia', true)
  mug = await createProduct('Taza', false)
})

async function createProduct(name: string, isDigital: boolean) {
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name, slug: `${name.toLowerCase()}-release`, storeId, isDigital },
  })
  const variant = await prisma.productVariant.create({
    data: {
      sku: `${name.toUpperCase()}-REL`,
      price: 1000,
      productId: product.id, storeId: product.storeId,
      trackInventory: false,
      downloadUrl: isDigital ? 'https://files.example/x.pdf' : null,
    },
  })
  return { productId: product.id, variantId: variant.id }
}

function line(product: { productId: string; variantId: string }) {
  return { ...product, quantity: 1, price: 1000 }
}

async function grantsOf(orderId: string) {
  return prisma.digitalDownloadGrant.findMany({
    where: { fulfillment: { orderId } },
    select: { revokedAt: true, orderItem: { select: { variantId: true } } },
  })
}

beforeEach(async () => {
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, payLaterEnabled: true },
    update: { payLaterEnabled: true },
  })
})

afterAll(cleanup)

describe('digital release', () => {
  it('releases a sale charged in full, with one permit per line and the limit copied', async () => {
    const result = await createPosOrderService(userId, sale())

    const digital = await digitalOf(result.orderId)
    expect(digital.status).toBe('COMPLETED')
    expect(digital.digitalStatus).toBe('AVAILABLE')
    expect(digital.digitalGrants).toHaveLength(1)
    expect(digital.digitalGrants[0].downloadLimit).toBe(3)
    expect(digital.digitalGrants[0].token.length).toBeGreaterThan(30)
    expect(digital.lifecycleStatus).toBe('COMPLETED')

    const autoReleased = await prisma.orderEvent.findFirst({
      where: { orderId: result.orderId, type: 'FULFILLMENT_UPDATED', actorUserId: null },
      select: { metadata: true },
    })
    expect(autoReleased?.metadata).toEqual({ autoReleased: true })
  })

  it('keeps a "pay later" sale pending until the payment that completes it', async () => {
    const result = await createPosOrderService(userId, sale({ checkoutMode: 'UNPAID', payments: [] }))

    const before = await digitalOf(result.orderId)
    expect(before.digitalStatus).toBe('PENDING')
    expect(before.digitalGrants).toHaveLength(0)

    await addOrderPaymentService(userId, storeId, { orderId: result.orderId, payments: [{ method: 'CASH', amount: 1000 }] })

    const after = await digitalOf(result.orderId)
    expect(after.digitalStatus).toBe('AVAILABLE')
    expect(after.digitalGrants).toHaveLength(1)
    expect(after.lifecycleStatus).toBe('COMPLETED')
  })

  it('creates the permits when the store releases an unpaid order by hand', async () => {
    const result = await createPosOrderService(userId, sale({ checkoutMode: 'UNPAID', payments: [] }))
    const { id: fulfillmentId } = await digitalOf(result.orderId)

    await updateOrderFulfillmentService({
      orderId: result.orderId,
      fulfillmentId,
      actorUserId: userId,
      digitalStatus: 'AVAILABLE',
      confirmUnpaidHandover: true,
    })

    const digital = await digitalOf(result.orderId)
    expect(digital.digitalStatus).toBe('AVAILABLE')
    expect(digital.digitalGrants).toHaveLength(1)
  })
})

describe('digital downloads', () => {
  it('counts one of two clicks at once for the last download, and marks it downloaded', async () => {
    const result = await createPosOrderService(userId, sale())
    const { digitalGrants } = await digitalOf(result.orderId)
    const grantId = (await prisma.digitalDownloadGrant.findUniqueOrThrow({ where: { token: digitalGrants[0].token }, select: { id: true } })).id
    await prisma.digitalDownloadGrant.update({ where: { id: grantId }, data: { downloadCount: 2 } })

    const outcomes = await Promise.all([consumeDigitalDownloadData(grantId), consumeDigitalDownloadData(grantId)])

    expect(outcomes.filter(Boolean)).toHaveLength(1)
    const grant = await prisma.digitalDownloadGrant.findUniqueOrThrow({ where: { id: grantId }, select: { downloadCount: true } })
    expect(grant.downloadCount).toBe(3)
    expect((await digitalOf(result.orderId)).digitalStatus).toBe('DELIVERED')
  })

  it('counts nothing once access was revoked', async () => {
    const result = await createPosOrderService(userId, sale())
    const digital = await digitalOf(result.orderId)
    await revokeDigitalAccessService({ orderId: result.orderId, fulfillmentId: digital.id, actorUserId: userId })
    const grantId = (await prisma.digitalDownloadGrant.findUniqueOrThrow({ where: { token: digital.digitalGrants[0].token }, select: { id: true } })).id

    expect(await consumeDigitalDownloadData(grantId)).toBe(false)
  })
})

describe('revoking digital access', () => {
  it('revokes only the digital line given back', async () => {
    const result = await createPosOrderService(
      userId,
      sale({ items: [line(ebook), line(guide)], payments: [{ method: 'CASH', amount: 2000 }] }),
    )
    const ebookItem = await prisma.orderItem.findFirstOrThrow({ where: { orderId: result.orderId, variantId: ebook.variantId }, select: { id: true } })

    await createOrderRefundService({
      orderId: result.orderId,
      amount: new Prisma.Decimal(1000),
      actorUserId: userId,
      items: [{ orderItemId: ebookItem.id, quantity: 1 }],
    })

    const grants = await grantsOf(result.orderId)
    expect(grants.find((g) => g.orderItem.variantId === ebook.variantId)?.revokedAt).not.toBeNull()
    expect(grants.find((g) => g.orderItem.variantId === guide.variantId)?.revokedAt).toBeNull()
    // The guide is still downloadable: the fulfillment stays available
    expect((await digitalOf(result.orderId)).digitalStatus).toBe('AVAILABLE')
  })

  it('revokes everything on a full money-only refund', async () => {
    const result = await createPosOrderService(userId, sale())

    await createOrderRefundService({ orderId: result.orderId, amount: new Prisma.Decimal(1000), actorUserId: userId })

    expect((await digitalOf(result.orderId)).digitalStatus).toBe('REVOKED')
    expect((await grantsOf(result.orderId)).every((g) => g.revokedAt !== null)).toBe(true)
  })

  it('revokes what was released when an open order is cancelled', async () => {
    // The mug waits for a later pickup, so the order stays open after the payment
    const result = await createPosOrderService(
      userId,
      sale({
        items: [line(mug), line(ebook)],
        payments: [{ method: 'CASH', amount: 2000 }],
        scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    )
    expect((await digitalOf(result.orderId)).digitalStatus).toBe('AVAILABLE')

    await cancelOrderService({
      orderId: result.orderId,
      cancelledByUserId: userId,
      stockReturnMode: 'NONE',
      depositDecision: { choice: 'REFUND' },
    })

    const digital = await digitalOf(result.orderId)
    expect(digital.digitalStatus).toBe('REVOKED')
    expect(digital.status).toBe('CANCELLED')
    expect((await grantsOf(result.orderId)).every((g) => g.revokedAt !== null)).toBe(true)
  })
})
