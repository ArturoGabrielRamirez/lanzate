/**
 * Get Download URL — Integration Tests (sales-d9-digital-unpaid-handover.md, audit D9)
 *
 * No screen calls this service today (grepped the whole repo — only the
 * action/service define and export it), but it's the only code that would
 * ever hand a buyer the real file. Before D9 it checked ownership, expiration
 * and the download limit, but never `digitalStatus` — any buyer with any
 * order for the product (paid or not, "available" or not) could download it
 * the moment a screen called it. Now it also requires the store to have
 * already made the item available (`updateOrderFulfillmentService`, D9).
 *
 * Against the real dev DB.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

setDefaultTimeout(60000)

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages'
import { getDownloadUrlService } from '@/features/products/services/get-download-url.service'
import { prisma } from '@/lib/prisma'

const OWNER_EMAIL = 'get-download-url-test@example.com'

let buyerId: string
let productId: string
let orderItemId: string
let fulfillmentId: string

/** Awaits a call and returns its error message, or null. Never use expect().rejects here (see memory note). */
async function rejectionOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return (error as Error).message
  }
}

async function cleanup() {
  const where = { order: { store: { owner: { email: OWNER_EMAIL } } } }
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.digitalProduct.deleteMany({ where: { product: { store: { owner: { email: OWNER_EMAIL } } } } })
  await prisma.product.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.branch.deleteMany({ where: { store: { owner: { email: OWNER_EMAIL } } } })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'get-download-url', supabaseId: 'get-download-url' } })
  const store = await prisma.store.create({ data: { name: 'Get Download Url', subdomain: 'get-download-url-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Ebook', slug: 'ebook-get-download-url', storeId: store.id, isDigital: true, trackInventory: false },
  })
  await prisma.digitalProduct.create({
    data: { productId: product.id, downloadUrl: 'https://example.com/ebook.pdf', fileName: 'ebook.pdf', fileType: 'application/pdf', fileSize: 1024 },
  })

  const order = await prisma.order.create({
    data: {
      storeId: store.id,
      branchId: branch.id,
      channel: 'STOREFRONT',
      saleNumber: 1,
      subtotal: 100,
      total: 100,
      paidTotal: 0,
      paymentStatus: 'UNPAID',
      userId: user.id,
      fulfillments: { create: { branchId: branch.id, type: 'DIGITAL', status: 'PENDING', digitalStatus: 'PENDING' } },
    },
    include: { fulfillments: true },
  })
  const orderItem = await prisma.orderItem.create({
    data: {
      orderId: order.id,
      productId: product.id,
      quantity: 1,
      currency: 'ARS',
      unitPrice: 100,
      price: 100,
      productNameSnapshot: 'Ebook',
      isDigitalSnapshot: true,
      lineSubtotal: 100,
      lineTotal: 100,
      fulfillmentId: order.fulfillments[0].id,
    },
  })

  buyerId = user.id
  productId = product.id
  orderItemId = orderItem.id
  fulfillmentId = order.fulfillments[0].id
})

afterAll(async () => {
  await cleanup()
})

describe('a digital product the store never made available', () => {
  it('rejects the download, even for the buyer who owns the order', async () => {
    const error = await rejectionOf(getDownloadUrlService(productId, orderItemId, buyerId))

    expect(error).toBe(PRODUCT_ERROR_MESSAGES.DOWNLOAD_NOT_AVAILABLE)
    expect((await prisma.digitalProduct.findUniqueOrThrow({ where: { productId } })).downloadCount).toBe(0)
  })
})

describe('a digital product the store made available', () => {
  it('returns the download URL and counts the download', async () => {
    await prisma.orderFulfillment.update({ where: { id: fulfillmentId }, data: { digitalStatus: 'AVAILABLE' } })

    const result = await getDownloadUrlService(productId, orderItemId, buyerId)

    expect(result.downloadUrl).toBe('https://example.com/ebook.pdf')
    expect((await prisma.digitalProduct.findUniqueOrThrow({ where: { productId } })).downloadCount).toBe(1)
  })
})
