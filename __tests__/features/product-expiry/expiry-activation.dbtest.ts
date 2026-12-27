/**
 * Activating expiry with initial lots — DB tests (stage 2a)
 * (agent-os/specs/2026-11-30-expiry-activation-with-lots/spec.md, 4.2)
 *
 * activateExpiryWithLotsService creates the initial lots of the stock without a lot and turns
 * `tracksExpiry` on, in one transaction, without touching stock or movements.
 *
 * WRITTEN, NOT RUN: the development database is the production one. Runs only through
 * `bun run test:db` with TEST_DATABASE_URL pointing at a throwaway database (agent-os/test-database.md).
 * Never run this file with `bun test` against the project's own database.
 *
 * Known limitation (spec 4.2) — what these tests do NOT prove: a sale or adjustment that already read
 * `tracksExpiry = false` before taking its locks can still run after this activation commits and leave
 * stock below the lots. The "concurrent sale" test below holds the stock row, so the activation reads the
 * new stock under its own lock and rejects; it does not cover that earlier read.
 *
 * Creates real rows with its own owners and stores (unique email and subdomain); every delete is scoped
 * by store, never by a bare `undefined`.
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages'
import { activateExpiryWithLotsService } from '@/features/product-expiry/services/activate-expiry-with-lots.service'
import type { ExpectedGap, InitialLotInput } from '@/features/product-expiry/types'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(120000)

const OWNER_EMAIL = 'expiry-activation-dbtest@example.com'
const OTHER_OWNER_EMAIL = 'expiry-activation-dbtest-other@example.com'
const FUTURE_DAY = '2099-01-31'

let userId: string
let storeId: string
let otherStoreId: string
let centroId: string
let norteId: string
let productId: string
let firstVariantId: string
let secondVariantId: string

async function cleanup() {
  for (const email of [OWNER_EMAIL, OTHER_OWNER_EMAIL]) {
    const owner = { owner: { email } }
    await prisma.productBatch.deleteMany({ where: { store: owner } })
    await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
    await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
    await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
    await prisma.product.deleteMany({ where: { store: owner } })
    await prisma.branch.deleteMany({ where: { store: owner } })
    await prisma.store.deleteMany({ where: owner })
    await prisma.user.deleteMany({ where: { email } })
  }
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

async function setStock(variantId: string, branchId: string, quantity: number) {
  await prisma.variantInventory.upsert({
    where: { variantId_branchId: { variantId, branchId } },
    create: { variantId, branchId, quantity },
    update: { quantity },
  })
}

const lot = (variantId: string, branchId: string, quantity: number, extra: Partial<InitialLotInput> = {}): InitialLotInput => ({
  variantId,
  branchId,
  quantity,
  expiryDate: FUTURE_DAY,
  ...extra,
})

const seen = (variantId: string, branchId: string, stock: number, lots = 0): ExpectedGap => ({ variantId, branchId, stock, lots })

function activate(expectedGaps: ExpectedGap[], lots: InitialLotInput[], overrides: { storeId?: string; productId?: string } = {}) {
  return activateExpiryWithLotsService({
    storeId: overrides.storeId ?? storeId,
    productId: overrides.productId ?? productId,
    createdByUserId: userId,
    expectedGaps,
    lots,
  })
}

async function tracksExpiry() {
  return (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).tracksExpiry
}

async function lotRows() {
  return prisma.productBatch.findMany({ where: { productId }, orderBy: [{ variantId: 'asc' }, { expiryDate: 'asc' }] })
}

async function stockOf(variantId: string, branchId: string) {
  return (await prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } }))?.quantity ?? null
}

async function movementCount() {
  return prisma.inventoryMovement.count({ where: { variant: { productId } } })
}

/** Waits until some backend of this database is waiting on a lock while running a statement on variant_inventory. */
async function waitForStockRowWaiter() {
  for (let attempt = 0; attempt < 100; attempt++) {
    const rows = await prisma.$queryRaw<{ waiting: bigint }[]>(Prisma.sql`
      SELECT COUNT(*) AS waiting
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND wait_event_type = 'Lock'
        AND query ILIKE '%variant_inventory%'
    `)
    if (Number(rows[0]?.waiting ?? 0) > 0) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error('the activation never blocked on the stock row')
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({ data: { email: OWNER_EMAIL, username: 'expiry-activation-dbtest', supabaseId: 'expiry-activation-dbtest' } })
  const otherUser = await prisma.user.create({
    data: { email: OTHER_OWNER_EMAIL, username: 'expiry-activation-dbtest-other', supabaseId: 'expiry-activation-dbtest-other' },
  })
  const store = await prisma.store.create({ data: { name: 'Activar con lotes', subdomain: 'expiry-activation-dbtest', ownerId: user.id } })
  const otherStore = await prisma.store.create({ data: { name: 'Otra tienda', subdomain: 'expiry-activation-dbtest-other', ownerId: otherUser.id } })
  const centro = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  const norte = await prisma.branch.create({ data: { name: 'Norte', storeId: store.id } })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Leche', slug: 'leche-expiry-activation-dbtest', storeId: store.id, trackInventory: true },
  })
  const first = await prisma.productVariant.create({
    data: { sku: 'EAD-ENTERA', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true },
  })
  const second = await prisma.productVariant.create({
    data: { sku: 'EAD-DESCREMADA', price: 100, productId: product.id, storeId: product.storeId, trackInventory: true },
  })

  userId = user.id
  storeId = store.id
  otherStoreId = otherStore.id
  centroId = centro.id
  norteId = norte.id
  productId = product.id
  firstVariantId = first.id
  secondVariantId = second.id
})

afterAll(async () => {
  await cleanup()
})

beforeEach(async () => {
  await prisma.product.update({ where: { id: productId }, data: { tracksExpiry: false, deletedAt: null } })
  await prisma.productVariant.updateMany({ where: { productId }, data: { deletedAt: null, trackInventory: true } })
  await prisma.branch.updateMany({ where: { storeId }, data: { deletedAt: null } })
  await prisma.productBatch.deleteMany({ where: { productId } })
  await prisma.inventoryMovement.deleteMany({ where: { variant: { productId } } })
  await prisma.variantInventory.deleteMany({ where: { variant: { productId } } })
})

describe('activateExpiryWithLotsService (real database)', () => {
  it('creates the lots, leaves stock identical, writes no movement, turns tracking on and leaves no gaps', async () => {
    await setStock(firstVariantId, centroId, 10)
    await setStock(secondVariantId, norteId, 4)

    const result = await activate(
      [seen(firstVariantId, centroId, 10), seen(secondVariantId, norteId, 4)],
      [lot(firstVariantId, centroId, 10, { batchCode: ' L-1 ' }), lot(secondVariantId, norteId, 4)],
    )

    expect(result).toEqual({ lotsCreated: 2 })
    expect(await tracksExpiry()).toBe(true)
    expect(await stockOf(firstVariantId, centroId)).toBe(10)
    expect(await stockOf(secondVariantId, norteId)).toBe(4)
    expect(await movementCount()).toBe(0)

    const lots = await lotRows()
    expect(lots).toHaveLength(2)
    const first = lots.find((row) => row.variantId === firstVariantId)
    expect(first).toMatchObject({ storeId, productId, branchId: centroId, quantity: 10, batchCode: 'L-1' })
    expect(first?.expiryDate.toISOString()).toBe('2099-01-31T00:00:00.000Z')

    // No gap left: stock = sum of lots at every variant x branch
    const sums = await prisma.productBatch.groupBy({ by: ['variantId', 'branchId'], where: { productId, quantity: { gt: 0 } }, _sum: { quantity: true } })
    expect(sums.map((row) => row._sum.quantity).sort()).toEqual([10, 4])
  })

  it('splits one gap into several lots', async () => {
    await setStock(firstVariantId, centroId, 10)

    const result = await activate(
      [seen(firstVariantId, centroId, 10)],
      [lot(firstVariantId, centroId, 3, { expiryDate: '2099-01-31' }), lot(firstVariantId, centroId, 7, { expiryDate: '2099-06-30' })],
    )

    expect(result).toEqual({ lotsCreated: 2 })
    expect((await lotRows()).map((row) => row.quantity)).toEqual([3, 7])
    expect(await stockOf(firstVariantId, centroId)).toBe(10)
    expect(await tracksExpiry()).toBe(true)
  })

  it('declares only the difference when the gap already has loose lots', async () => {
    await setStock(firstVariantId, centroId, 10)
    await prisma.productBatch.create({
      data: { storeId, productId, variantId: firstVariantId, branchId: centroId, quantity: 4, expiryDate: new Date('2099-01-01'), receivedAt: new Date() },
    })

    expect(await activate([seen(firstVariantId, centroId, 10, 4)], [lot(firstVariantId, centroId, 6)])).toEqual({ lotsCreated: 1 })
    expect(await lotRows()).toHaveLength(2)
  })

  it('rolls everything back when the lots cannot be created: no lots, tracking still off, stock untouched', async () => {
    await setStock(firstVariantId, centroId, 10)
    await setStock(secondVariantId, centroId, 5)

    // A NUL character is rejected by Postgres text columns, so the single createMany fails as a whole
    // (if Prisma rejects it earlier the effect on the invariants below is the same).
    const outcome = await rejectionOf(
      activate(
        [seen(firstVariantId, centroId, 10), seen(secondVariantId, centroId, 5)],
        [lot(firstVariantId, centroId, 10), lot(secondVariantId, centroId, 5, { batchCode: 'bad\u0000code' })],
      ),
    )

    expect(outcome).not.toBeNull()
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
    expect(await stockOf(firstVariantId, centroId)).toBe(10)
    expect(await stockOf(secondVariantId, centroId)).toBe(5)
  })

  it('STOCK_LOT_GAP_CHANGED when the stock changed since the preview, and nothing is written', async () => {
    await setStock(firstVariantId, centroId, 10)

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 8)], [lot(firstVariantId, centroId, 8)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED,
    )
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })

  it('STOCK_LOT_GAP_CHANGED when a sale-like stock change commits while the activation waits for the stock row', async () => {
    // NOTE (spec 4.2, known limitation): this does NOT prove the case of a sale that already read
    // `tracksExpiry = false` before taking its locks and runs after the activation commits. Here the
    // activation always reads the stock under its own lock, after the change.
    await setStock(firstVariantId, centroId, 10)

    let activation: Promise<string | null> | null = null

    await rejectionOf(
      prisma.$transaction(
        async (helper) => {
          await helper.$queryRaw(Prisma.sql`
            SELECT 1 FROM variant_inventory WHERE variant_id = ${firstVariantId} AND branch_id = ${centroId} FOR UPDATE
          `)
          activation = rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)]))
          await waitForStockRowWaiter()
          await helper.variantInventory.update({
            where: { variantId_branchId: { variantId: firstVariantId, branchId: centroId } },
            data: { quantity: 9 },
          })
          // returning (not throwing) commits the 10 -> 9 change
        },
        { timeout: 30000, maxWait: 10000 },
      ),
    )

    expect(await (activation ?? Promise.resolve('activation never started'))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.STOCK_LOT_GAP_CHANGED)
    expect(await stockOf(firstVariantId, centroId)).toBe(9)
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })

  it('a double submit: one wins, the other gets PRODUCT_ALREADY_TRACKING_EXPIRY, and lots are not duplicated', async () => {
    await setStock(firstVariantId, centroId, 10)
    const call = () => activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)])

    const results = await Promise.allSettled([call(), call()])

    const fulfilled = results.filter((result) => result.status === 'fulfilled')
    const rejected = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect((rejected[0].reason as Error).message).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_ALREADY_TRACKING_EXPIRY)

    expect(await lotRows()).toHaveLength(1)
    expect(await stockOf(firstVariantId, centroId)).toBe(10)
    expect(await tracksExpiry()).toBe(true)
    expect(await movementCount()).toBe(0)
  })

  it('rejects when the product already tracks expiry', async () => {
    await setStock(firstVariantId, centroId, 10)
    await prisma.product.update({ where: { id: productId }, data: { tracksExpiry: true } })

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.PRODUCT_ALREADY_TRACKING_EXPIRY,
    )
    expect(await lotRows()).toHaveLength(0)
  })

  it('BATCH_BRANCH_CLOSED when the branch of a gap was closed, and nothing is written', async () => {
    await setStock(firstVariantId, norteId, 10)
    await prisma.branch.update({ where: { id: norteId }, data: { deletedAt: new Date() } })

    expect(await rejectionOf(activate([seen(firstVariantId, norteId, 10)], [lot(firstVariantId, norteId, 10)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_BRANCH_CLOSED,
    )
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })

  it('BATCH_TARGET_DELETED when the variant of a gap is archived', async () => {
    await setStock(firstVariantId, centroId, 10)
    await prisma.productVariant.update({ where: { id: firstVariantId }, data: { deletedAt: new Date() } })

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED,
    )
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })

  it('INITIAL_LOTS_GAP_NOT_DECLARABLE when the variant does not control stock but has a stock row', async () => {
    await setStock(firstVariantId, centroId, 10)
    await prisma.productVariant.update({ where: { id: firstVariantId }, data: { trackInventory: false } })

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_GAP_NOT_DECLARABLE,
    )
    expect(await lotRows()).toHaveLength(0)
  })

  it('BATCH_TARGET_DELETED when the product is deleted', async () => {
    await setStock(firstVariantId, centroId, 10)
    await prisma.product.update({ where: { id: productId }, data: { deletedAt: new Date() } })

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_TARGET_DELETED,
    )
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })

  it('BATCH_NOT_FOUND for a product of another store (no IDOR) and for a product that does not exist', async () => {
    await setStock(firstVariantId, centroId, 10)

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 10)], { storeId: otherStoreId }))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND,
    )
    expect(await rejectionOf(activate([], [], { productId: 'no-such-product' }))).toBe(PRODUCT_EXPIRY_ERROR_MESSAGES.BATCH_NOT_FOUND)
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })

  it('rejects lots that do not add up (SUM_MISMATCH) without creating anything', async () => {
    await setStock(firstVariantId, centroId, 10)

    expect(await rejectionOf(activate([seen(firstVariantId, centroId, 10)], [lot(firstVariantId, centroId, 7)]))).toBe(
      PRODUCT_EXPIRY_ERROR_MESSAGES.INITIAL_LOTS_SUM_MISMATCH,
    )
    expect(await lotRows()).toHaveLength(0)
    expect(await tracksExpiry()).toBe(false)
  })
})
