/**
 * Buyer data the public storefront sends — Integration Tests (sales-full-audit-2026-10-28.md, A6)
 *
 * Against the real dev DB:
 * - the order tracking page only finds online orders of the store in the URL
 *   (not another store's, not POS sales), and never sends the user id, the
 *   email, internal notes or free-text reasons;
 * - "Mis pedidos" and the profile summary list only online orders — on a POS
 *   sale `userId` is the cashier, so the owner used to see their own POS
 *   sales there as if they were purchases.
 */

import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { getBuyerOrdersData } from '@/features/storefront/orders/data/get-buyer-orders.data'
import { getBuyerStoreOrdersSummaryData } from '@/features/storefront/orders/data/get-buyer-store-orders-summary.data'
import { getStorefrontOrderTrackingData } from '@/features/storefront/orders/data/get-storefront-order-tracking.data'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(60000)

const OWNER_EMAIL = 'buyer-data-exposure-test@example.com'
const GUEST_EMAIL = 'guest-buyer-a6@example.com'
const SUBDOMAIN = 'buyer-data-a6-test'
const OTHER_SUBDOMAIN = 'buyer-data-a6-other'

let ownerId: string
let storeId: string
let otherStoreId: string
let guestOrderId: string
let ownOrderId: string
let posOrderId: string
let otherStoreOrderId: string

async function cleanup() {
  const where = { store: { owner: { email: OWNER_EMAIL } } }
  await prisma.orderEvent.deleteMany({ where: { order: where } })
  await prisma.order.deleteMany({ where })
  await prisma.branch.deleteMany({ where })
  await prisma.store.deleteMany({ where: { owner: { email: OWNER_EMAIL } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
}

async function createOrder(data: {
  storeId: string
  branchId: string
  channel: 'POS' | 'STOREFRONT'
  saleNumber: number
  userId: string | null
  customerEmail?: string
}) {
  const order = await prisma.order.create({
    data: { ...data, subtotal: 100, total: 100 },
  })
  return order.id
}

beforeAll(async () => {
  await cleanup()
  const owner = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'buyer-data-a6', supabaseId: 'buyer-data-a6' } })
  const store = await prisma.store.create({ data: { name: 'A6 Store', subdomain: SUBDOMAIN, ownerId: owner.id } })
  const other = await prisma.store.create({ data: { name: 'A6 Other', subdomain: OTHER_SUBDOMAIN, ownerId: owner.id } })
  const branch = await prisma.branch.create({ data: { name: 'Main', storeId: store.id, isMain: true } })
  const otherBranch = await prisma.branch.create({ data: { name: 'Main', storeId: other.id, isMain: true } })

  ownerId = owner.id
  storeId = store.id
  otherStoreId = other.id

  guestOrderId = await createOrder({ storeId, branchId: branch.id, channel: 'STOREFRONT', saleNumber: 1, userId: null, customerEmail: GUEST_EMAIL })
  // The owner bought online in their own store, and also cashed a POS sale (userId = cashier)
  ownOrderId = await createOrder({ storeId, branchId: branch.id, channel: 'STOREFRONT', saleNumber: 2, userId: ownerId, customerEmail: OWNER_EMAIL })
  posOrderId = await createOrder({ storeId, branchId: branch.id, channel: 'POS', saleNumber: 3, userId: ownerId })
  otherStoreOrderId = await createOrder({ storeId: otherStoreId, branchId: otherBranch.id, channel: 'STOREFRONT', saleNumber: 1, userId: null, customerEmail: GUEST_EMAIL })

  await prisma.orderEvent.createMany({
    data: [
      { orderId: guestOrderId, type: 'CREATED', to: { lifecycleStatus: 'OPEN' } },
      {
        orderId: guestOrderId,
        type: 'NOTE_ADDED',
        message: 'Stock notes recorded by the sale (expired units sold or lots short).',
        metadata: { stockWarnings: [] },
      },
      {
        orderId: guestOrderId,
        type: 'CANCELLED',
        from: { lifecycleStatus: 'OPEN' },
        to: { lifecycleStatus: 'CANCELLED', reasonCode: 'OTHER', reasonText: 'Cliente pesado, no venderle' },
      },
    ],
  })
})

afterAll(async () => {
  await cleanup()
})

describe('getStorefrontOrderTrackingData', () => {
  it('finds an online order of the store in the URL', async () => {
    const data = await getStorefrontOrderTrackingData(guestOrderId, SUBDOMAIN)
    expect(data?.orderId).toBe(guestOrderId)
  })

  it('does not find it from another store', async () => {
    expect(await getStorefrontOrderTrackingData(guestOrderId, OTHER_SUBDOMAIN)).toBeNull()
    expect(await getStorefrontOrderTrackingData(otherStoreOrderId, SUBDOMAIN)).toBeNull()
  })

  it('does not find POS sales', async () => {
    expect(await getStorefrontOrderTrackingData(posOrderId, SUBDOMAIN)).toBeNull()
  })

  it('never sends the user id or the email', async () => {
    const guest = await getStorefrontOrderTrackingData(guestOrderId, SUBDOMAIN)
    const own = await getStorefrontOrderTrackingData(ownOrderId, SUBDOMAIN)

    expect(guest).not.toHaveProperty('userId')
    expect(guest).not.toHaveProperty('customerEmail')
    expect(JSON.stringify(guest)).not.toContain(GUEST_EMAIL)
    expect(JSON.stringify(own)).not.toContain(ownerId)
    expect(JSON.stringify(own)).not.toContain(OWNER_EMAIL)
  })

  it('offers the account banner only on the guest order', async () => {
    expect((await getStorefrontOrderTrackingData(guestOrderId, SUBDOMAIN))?.canClaimAccount).toBe(true)
    expect((await getStorefrontOrderTrackingData(ownOrderId, SUBDOMAIN))?.canClaimAccount).toBe(false)
  })

  it('leaves internal notes and free-text reasons out of the timeline', async () => {
    const data = await getStorefrontOrderTrackingData(guestOrderId, SUBDOMAIN)

    expect(data?.events.map((event) => event.eventType)).toEqual(['CREATED', 'CANCELLED'])
    expect(data?.events[1]?.to).toEqual({ lifecycleStatus: 'CANCELLED' })
    const serialized = JSON.stringify(data)
    expect(serialized).not.toContain('Stock notes')
    expect(serialized).not.toContain('no venderle')
  })
})

describe('"Mis pedidos" and the profile summary', () => {
  it('lists only the online orders of the buyer, not the POS sales they cashed', async () => {
    const result = await getBuyerOrdersData(ownerId, storeId, 1)

    expect(result.orders.map((order) => order.id)).toEqual([ownOrderId])
    expect(result.total).toBe(1)
  })

  it('the profile summary counts only online orders too', async () => {
    const summary = await getBuyerStoreOrdersSummaryData(ownerId, storeId)

    expect(summary.orderCount).toBe(1)
    expect(summary.recentOrders.map((order) => order.id)).toEqual([ownOrderId])
  })
})
