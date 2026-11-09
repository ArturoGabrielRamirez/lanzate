/**
 * The lots of an archived product stay in Vencimientos and in the alerts, tagged
 * (agent-os/audits/sales-bajo-archived-product-lots.md)
 *
 * Archiving a product from its status (not "Eliminar producto") is a reversible pause: it isn't
 * sold at the POS or in the store, but its lots still exist and expire. They keep showing — and
 * keep counting — with the product's status, so the screen can say why they don't sell. A deleted
 * product (`deletedAt`) is left out of the alerts, like everywhere else in the panel.
 *
 * No database: `@/features/core` is mocked (mockBarrelExports) and each query returns what the
 * test sets, so nothing here reaches the database in `.env`.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test'

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports'

const STORE_ID = 'store-1'
const USER_ID = 'user-1'

let batchFindManyArgs: unknown[] = []
let alertBatches: unknown[] = []
let pendingCreditBatches: unknown[] = []
let productFindManyArgs: unknown[] = []
let products: unknown[] = []

function daysFromNow(days: number): Date {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() + days)
  return date
}

mock.module('@/features/core', () =>
  mockBarrelExports('features/core/index.ts', {
    prisma: {
      storeAlertSettings: { findUnique: async () => null },
      storeAlertDismissal: { findMany: async () => [] },
      productBatch: {
        findMany: async (args: { where: { holdStatus?: string } }) => {
          batchFindManyArgs.push(args)
          return args.where.holdStatus === 'PENDING_CREDIT' ? pendingCreditBatches : alertBatches
        },
      },
      product: {
        findMany: async (args: unknown) => {
          productFindManyArgs.push(args)
          return products
        },
      },
    },
  }),
)

mock.module('@/features/product-expiry/data/get-stock-lot-gaps.data', () => ({
  getStockLotGapsData: async () => [],
}))

const { classifyStoreBatchAlertsService } = await import(
  '@/features/product-expiry/services/classify-store-batch-alerts.service'
)
const { getExpiryAlertCountData } = await import('@/features/product-expiry/data/get-expiry-alert-count.data')
const { getStoreAlertItemsData } = await import('@/features/stores/data/get-store-alert-items.data')
const { getProductsWithExpiryTrackingData } = await import(
  '@/features/product-expiry/data/get-products-with-expiry-tracking.data'
)
const { getProductsWithoutExpiryTrackingData } = await import(
  '@/features/product-expiry/data/get-products-without-expiry-tracking.data'
)

function alertBatch(id: string, status: 'ACTIVE' | 'ARCHIVED' | 'DRAFT', expiryInDays: number) {
  return {
    id,
    batchCode: `L-${id}`,
    quantity: 4,
    expiryDate: daysFromNow(expiryInDays),
    product: { name: `Producto ${id}`, status, expiryAlertDaysOverride: null },
  }
}

beforeEach(() => {
  batchFindManyArgs = []
  alertBatches = []
  pendingCreditBatches = []
  productFindManyArgs = []
  products = []
})

describe('classifyStoreBatchAlertsService', () => {
  it('leaves deleted products out and asks for the product status', async () => {
    await classifyStoreBatchAlertsService(STORE_ID)

    const args = batchFindManyArgs[0] as {
      where: Record<string, unknown>
      select: { product: { select: Record<string, boolean> } }
    }
    expect(args.where).toEqual({ storeId: STORE_ID, quantity: { gt: 0 }, product: { deletedAt: null } })
    expect(args.select.product.select.status).toBe(true)
  })

  it('still classifies the lots of an archived product, with its status', async () => {
    alertBatches = [alertBatch('archived', 'ARCHIVED', -2), alertBatch('active', 'ACTIVE', 3), alertBatch('draft', 'DRAFT', 1)]

    const { expired, nearExpiry } = await classifyStoreBatchAlertsService(STORE_ID)

    expect(expired.map((alert) => [alert.id, alert.productStatus])).toEqual([['archived', 'ARCHIVED']])
    expect(nearExpiry.map((alert) => [alert.id, alert.productStatus])).toEqual([
      ['active', 'ACTIVE'],
      ['draft', 'DRAFT'],
    ])
  })
})

describe('getExpiryAlertCountData', () => {
  it('counts the lots of an archived product: they are real units that expire', async () => {
    alertBatches = [alertBatch('archived', 'ARCHIVED', -2), alertBatch('active', 'ACTIVE', -1)]

    expect(await getExpiryAlertCountData(STORE_ID)).toEqual({ expired: 2, nearExpiry: 0 })
  })
})

describe('getStoreAlertItemsData', () => {
  it('carries the product status on expiry and pending-credit alerts', async () => {
    alertBatches = [alertBatch('archived', 'ARCHIVED', -2)]
    pendingCreditBatches = [
      {
        id: 'credit',
        batchCode: 'L-credit',
        quantity: 3,
        expiryDate: daysFromNow(-5),
        product: { name: 'Producto credit', status: 'ARCHIVED' },
      },
    ]

    const items = await getStoreAlertItemsData(STORE_ID, USER_ID)

    expect(items.map((item) => [item.id, item.alertType, item.productStatus])).toEqual([
      ['archived', 'EXPIRED', 'ARCHIVED'],
      ['credit', 'PENDING_CREDIT', 'ARCHIVED'],
    ])
    const creditArgs = batchFindManyArgs.find(
      (args) => (args as { where: { holdStatus?: string } }).where.holdStatus === 'PENDING_CREDIT',
    ) as { select: { product: { select: Record<string, boolean> } } }
    expect(creditArgs.select.product.select.status).toBe(true)
  })
})

describe('Vencimientos lists', () => {
  it('a tracked product row carries its status', async () => {
    products = [
      {
        id: 'prod-1',
        name: 'Leche',
        status: 'ARCHIVED',
        expiryAlertDaysOverride: null,
        variants: [],
        productBatches: [],
      },
    ]

    const rows = await getProductsWithExpiryTrackingData(STORE_ID)

    const args = productFindManyArgs[0] as { where: Record<string, unknown>; select: Record<string, unknown> }
    expect(args.where).toEqual({ storeId: STORE_ID, tracksExpiry: true, deletedAt: null })
    expect(args.select.status).toBe(true)
    expect(rows[0].status).toBe('ARCHIVED')
  })

  it('an untracked product row asks for its status', async () => {
    await getProductsWithoutExpiryTrackingData(STORE_ID)

    const args = productFindManyArgs[0] as { select: Record<string, unknown> }
    expect(args.select).toEqual({ id: true, name: true, status: true })
  })
})
