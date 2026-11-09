/**
 * Sale replays and the alias snapshot — Integration Tests (audit M30)
 *
 * - A sale sent again with the same clientReferenceId (double submit, offline
 *   replay) gets the saved sale back marked `replayed`, so the action doesn't
 *   repeat its snapshot, activity log and notification.
 * - The alias snapshot reads the payment methods the sale used: the main
 *   branch's when they are shared (perBranchPaymentMethods off), the branch's
 *   own otherwise. Before, it always read the selling branch.
 * - A Mercado Pago payment charged by hand keeps its alias MP and link; one
 *   verified against MP is left alone.
 * - A transfer collected later ("Agregar pago") gets its alias too, next to its
 *   reference, and an existing snapshot is never rewritten.
 *
 * Against the real dev DB, with real POS sales.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { snapshotPaymentAliasData } from '@/features/sales/data/snapshot-payment-alias.data'
import { addOrderPaymentService } from '@/features/sales/services/add-order-payment.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import type { PosOrderInput } from '@/features/sales/types'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'order-replay-alias-test@example.com'

let ownerId: string
let storeId: string
let centroId: string
let norteId: string
let remera: { productId: string; variantId: string }

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: { owner: { email: OWNER_EMAIL } } } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.storeCheckoutSettings.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function setPerBranch(perBranchPaymentMethods: boolean) {
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId },
    create: { storeId, perBranchPaymentMethods },
    update: { perBranchPaymentMethods },
  })
}

/** One Remera ($100) sold at `branchId`, paid with `payments` (or left unpaid). */
async function sell(branchId: string, overrides: Partial<PosOrderInput> = {}) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId: remera.variantId, branchId } },
    create: { variantId: remera.variantId, branchId, quantity: 50 },
    update: { quantity: 50 },
  })
  return createPosOrderService(ownerId, {
    storeId,
    branchId,
    items: [{ ...remera, quantity: 1, price: 100 }],
    payments: [{ method: 'TRANSFER', amount: 100 }],
    fulfillmentType: 'PICKUP',
    ...overrides,
  })
}

async function metadataOf(orderId: string, method: 'TRANSFER' | 'MERCADOPAGO') {
  const payment = await prisma.orderPayment.findFirstOrThrow({ where: { orderId, method }, orderBy: { createdAt: 'desc' } })
  return (payment.metadata ?? {}) as Record<string, unknown>
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'order-replay-alias', supabaseId: 'order-replay-alias' } })
  const store = await prisma.store.create({ data: { name: 'Replay Alias', subdomain: 'order-replay-alias-test', ownerId: owner.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  await prisma.branchPaymentMethod.createMany({
    data: [
      { branchId: centro.id, method: 'CASH' },
      { branchId: centro.id, method: 'TRANSFER', alias: 'centro.alias' },
      { branchId: centro.id, method: 'MERCADOPAGO', aliasMp: 'centro.mp', paymentLink: 'https://mpago.la/centro' },
      { branchId: norte.id, method: 'TRANSFER', alias: 'norte.alias' },
    ],
  })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Remera', slug: 'remera-order-replay-alias', storeId: store.id, trackInventory: true },
  })
  const variant = await prisma.productVariant.create({ data: { sku: 'ORA-REMERA', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } })

  ownerId = owner.id
  storeId = store.id
  centroId = centro.id
  norteId = norte.id
  remera = { productId: product.id, variantId: variant.id }
})

afterAll(async () => {
  await cleanup()
})

describe('M30 — a sale sent again comes back marked as a replay', () => {
  it('the first submit creates it, the second returns the same sale as replayed', async () => {
    await setPerBranch(true)
    const clientReferenceId = crypto.randomUUID()
    const first = await sell(centroId, { clientReferenceId })
    const second = await sell(centroId, { clientReferenceId })

    expect(first.replayed).toBe(false)
    expect(second.replayed).toBe(true)
    expect(second.orderId).toBe(first.orderId)
    expect(await prisma.order.count({ where: { storeId, clientReferenceId } })).toBe(1)
  })

  it('a sale without clientReferenceId is never a replay', async () => {
    await setPerBranch(true)
    expect((await sell(centroId)).replayed).toBe(false)
  })
})

describe('M30 — the alias snapshot reads the methods the sale used', () => {
  it('shared methods: a transfer at Norte keeps the main branch alias', async () => {
    await setPerBranch(false)
    const sale = await sell(norteId)
    await snapshotPaymentAliasData(sale.orderId)
    expect((await metadataOf(sale.orderId, 'TRANSFER')).aliasSnapshot).toBe('centro.alias')
  })

  it('per-branch methods: a transfer at Norte keeps Norte alias', async () => {
    await setPerBranch(true)
    const sale = await sell(norteId)
    await snapshotPaymentAliasData(sale.orderId)
    expect((await metadataOf(sale.orderId, 'TRANSFER')).aliasSnapshot).toBe('norte.alias')
  })

  it('never rewrites an existing snapshot', async () => {
    await setPerBranch(true)
    const sale = await sell(centroId)
    await snapshotPaymentAliasData(sale.orderId)
    await prisma.branchPaymentMethod.updateMany({ where: { branchId: centroId, method: 'TRANSFER' }, data: { alias: 'centro.nuevo' } })
    try {
      await snapshotPaymentAliasData(sale.orderId)
      expect((await metadataOf(sale.orderId, 'TRANSFER')).aliasSnapshot).toBe('centro.alias')
    } finally {
      await prisma.branchPaymentMethod.updateMany({ where: { branchId: centroId, method: 'TRANSFER' }, data: { alias: 'centro.alias' } })
    }
  })
})

describe('M30 — Mercado Pago charged by hand', () => {
  it('keeps the alias MP and the link', async () => {
    await setPerBranch(true)
    const sale = await sell(centroId, { payments: [{ method: 'MERCADOPAGO', amount: 100 }] })
    await snapshotPaymentAliasData(sale.orderId)
    const metadata = await metadataOf(sale.orderId, 'MERCADOPAGO')
    expect(metadata.aliasMpSnapshot).toBe('centro.mp')
    expect(metadata.paymentLinkSnapshot).toBe('https://mpago.la/centro')
  })

  it('leaves a payment verified against Mercado Pago alone', async () => {
    await setPerBranch(true)
    const sale = await sell(centroId, { payments: [{ method: 'MERCADOPAGO', amount: 100 }] })
    await prisma.orderPayment.updateMany({
      where: { orderId: sale.orderId, method: 'MERCADOPAGO' },
      data: { mpPaymentId: `ora-${crypto.randomUUID()}`, metadata: {} },
    })
    await snapshotPaymentAliasData(sale.orderId)
    expect(await metadataOf(sale.orderId, 'MERCADOPAGO')).toEqual({})
  })
})

describe('M30 — a transfer collected later', () => {
  it('"Agregar pago" keeps the alias next to its reference', async () => {
    await setPerBranch(true)
    const sale = await sell(centroId, { checkoutMode: 'UNPAID', payments: [] })
    await addOrderPaymentService(ownerId, storeId, {
      orderId: sale.orderId,
      payments: [{ method: 'TRANSFER', amount: 100 }],
      reference: 'op-123',
    })
    const metadata = await metadataOf(sale.orderId, 'TRANSFER')
    expect(metadata.aliasSnapshot).toBe('centro.alias')
    expect(metadata.reference).toBe('op-123')
  })
})
