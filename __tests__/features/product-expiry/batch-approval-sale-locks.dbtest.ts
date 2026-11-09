/**
 * Approving a lot report and selling at the same time don't deadlock — DB tests
 * (sales-full-audit-2026-10-28.md, bajo de Lotes; agent-os/audits/sales-bajo-batch-approval-deadlock.md)
 *
 * A sale locks the variant × branch stock row FOR UPDATE before it touches
 * any lot (deductOrderStockData). Since A10 the approval takes that same row
 * first too (lockBatchStockRowData), so the two serialize on it and can't
 * wait on each other. Before A10 the approval changed the lot first and
 * locked the stock row afterwards: a deadlock with a sale was possible.
 *
 * - Deterministic order: a helper transaction holds the stock row; the
 *   approval blocks on it, and at that moment it must not hold the lot nor the
 *   report (FOR UPDATE NOWAIT on both works). Before A10 the NOWAIT on the lot
 *   failed. A race almost never lands in a deadlock's window, so this is the
 *   only way to test the lock order against real Postgres.
 * - Race: an approval and a POS sale of two variants (the lot's one and
 *   another that sorts before or after it), ten rounds. Both succeed and stock
 *   equals the lots in both variants.
 *
 * Creates and deletes real rows: runs only through `bun run test:db` with
 * TEST_DATABASE_URL (agent-os/test-database.md).
 */

import { Prisma } from '@prisma/client'
import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from 'bun:test'

import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service'
import { createPosOrderService } from '@/features/sales/services/create-pos-order.service'
import { prisma } from '@/lib/prisma'

setDefaultTimeout(120000)

const OWNER_EMAIL = 'batch-approval-sale-locks-test@example.com'

let userId: string
let storeId: string
let branchId: string
let productId: string
/** The three variants sorted by id: the lot's variant is the middle one, so the sale's other variant sorts before or after it. */
let lowVariantId: string
let lotVariantId: string
let highVariantId: string

async function cleanup() {
  const owner = { owner: { email: OWNER_EMAIL } }
  const where = { order: { store: owner } }
  await prisma.batchConsumption.deleteMany({ where: { batch: { store: owner } } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { store: owner } } })
  await prisma.productBatch.deleteMany({ where: { store: owner } })
  await prisma.inventoryMovement.deleteMany({ where: { branch: { store: owner } } })
  await prisma.inventoryReservation.deleteMany({ where })
  await prisma.orderEvent.deleteMany({ where })
  await prisma.orderPayment.deleteMany({ where })
  await prisma.orderItem.deleteMany({ where })
  await prisma.orderFulfillment.deleteMany({ where })
  await prisma.order.deleteMany({ where: { store: owner } })
  await prisma.variantInventory.deleteMany({ where: { variant: { product: { store: owner } } } })
  await prisma.productVariant.deleteMany({ where: { product: { store: owner } } })
  await prisma.product.deleteMany({ where: { store: owner } })
  await prisma.branchPaymentMethod.deleteMany({ where: { branch: { store: owner } } })
  await prisma.branch.deleteMany({ where: { store: owner } })
  await prisma.store.deleteMany({ where: owner })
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

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

/** Wipes this product's lots, reports, movements and stock (always scoped to this test's product). */
async function resetLots() {
  const variants = { variantId: { in: [lowVariantId, lotVariantId, highVariantId] } }
  await prisma.batchConsumption.deleteMany({ where: { batch: { productId } } })
  await prisma.batchAdjustment.deleteMany({ where: { batch: { productId } } })
  await prisma.productBatch.deleteMany({ where: { productId } })
  await prisma.inventoryMovement.deleteMany({ where: variants })
  await prisma.variantInventory.deleteMany({ where: variants })
}

/** Two lots for a variant (3 that expire soon, 5 later) and stock = their sum. Returns the soon one. */
async function setLots(variantId: string) {
  const soon = await prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId, quantity: 3, expiryDate: daysFromNow(5), receivedAt: daysFromNow(-5) },
  })
  await prisma.productBatch.create({
    data: { storeId, productId, variantId, branchId, quantity: 5, expiryDate: daysFromNow(20), receivedAt: daysFromNow(-5) },
  })
  await prisma.variantInventory.create({ data: { variantId, branchId, quantity: 8 } })
  return soon
}

async function stockAndLots(variantId: string) {
  const [row, lots] = await Promise.all([
    prisma.variantInventory.findUnique({ where: { variantId_branchId: { variantId, branchId } } }),
    prisma.productBatch.aggregate({ where: { variantId, branchId, quantity: { gt: 0 } }, _sum: { quantity: true } }),
  ])
  return { stock: row?.quantity ?? 0, lots: lots._sum.quantity ?? 0 }
}

type ReportType = 'PERDIDA_TOTAL' | 'RENOVADO' | 'CORRECCION_CANTIDAD'

function report(batchId: string, type: ReportType) {
  return prisma.batchAdjustment.create({ data: { batchId, type, reason: 'Prueba de candados', reportedById: userId } })
}

function approve(adjustmentId: string, type: ReportType) {
  const newQuantity = type === 'PERDIDA_TOTAL' ? undefined : 2
  return approveBatchAdjustmentService({ adjustmentId, approvedById: userId, isOwnerOrAdmin: true, storeId, newQuantity })
}

/** A POS cash sale of one unit of each variant. */
function sell(variantIds: string[]) {
  return createPosOrderService(userId, {
    storeId,
    branchId,
    items: variantIds.map((variantId) => ({ productId, variantId, quantity: 1, price: 100 })),
    payments: [{ method: 'CASH', amount: variantIds.length * 100 }],
  })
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
  throw new Error('the approval never blocked on the stock row')
}

/** Thrown out of the helper transaction so it rolls back once it's done checking. */
class RollbackHelper extends Error {}

/**
 * Holds the lot variant's stock row FOR UPDATE, starts the approval, waits for
 * it to block on that row, and from the helper tries the lot and the report
 * with NOWAIT. Returns what each NOWAIT said (null = it got the lock) and the
 * approval's own outcome once the helper lets go.
 */
async function approveWhileStockRowIsHeld(adjustmentId: string, lotId: string, type: ReportType) {
  let approval: Promise<string | null> | null = null
  const nowait: { lot: string | null; report: string | null } = { lot: null, report: null }

  const helperOutcome = await rejectionOf(
    prisma.$transaction(
      async (helper) => {
        await helper.$queryRaw(Prisma.sql`
          SELECT 1 FROM variant_inventory WHERE variant_id = ${lotVariantId} AND branch_id = ${branchId} FOR UPDATE
        `)
        approval = rejectionOf(approve(adjustmentId, type))
        await waitForStockRowWaiter()

        // A failed statement aborts the transaction: a savepoint per probe keeps the helper usable
        for (const [key, table, id] of [['lot', 'product_batches', lotId], ['report', 'batch_adjustments', adjustmentId]] as const) {
          await helper.$executeRaw(Prisma.sql`SAVEPOINT probe`)
          const error = await rejectionOf(
            helper.$queryRaw(Prisma.sql`SELECT 1 FROM ${Prisma.raw(table)} WHERE id = ${id} FOR UPDATE NOWAIT`),
          )
          nowait[key] = error
          await helper.$executeRaw(Prisma.sql`ROLLBACK TO SAVEPOINT probe`)
        }
        throw new RollbackHelper('done')
      },
      { timeout: 30000, maxWait: 10000 },
    ),
  )

  return { helperOutcome, nowait, approvalOutcome: await (approval ?? Promise.resolve('approval never started')) }
}

beforeAll(async () => {
  await cleanup()
  const user = await prisma.user.create({
    data: { email: OWNER_EMAIL, username: 'batch-approval-sale-locks', supabaseId: 'batch-approval-sale-locks' },
  })
  const store = await prisma.store.create({ data: { name: 'Candados aprobar y vender', subdomain: 'batch-approval-sale-locks-test', ownerId: user.id } })
  const branch = await prisma.branch.create({ data: { name: 'Centro', storeId: store.id, isMain: true } })
  await prisma.branchPaymentMethod.createMany({ data: [{ branchId: branch.id, method: 'CASH' }] })
  const product = await prisma.product.create({
    data: { status: 'ACTIVE', name: 'Yogur', slug: 'yogur-batch-approval-sale-locks', storeId: store.id, trackInventory: true, tracksExpiry: true },
  })
  const variants = []
  for (const flavor of ['FRUTILLA', 'VAINILLA', 'DURAZNO']) {
    variants.push(await prisma.productVariant.create({ data: { sku: `BASL-${flavor}`, price: 100, productId: product.id, storeId: product.storeId, trackInventory: true } }))
  }
  const [low, middle, high] = variants.map((variant) => variant.id).sort()

  userId = user.id
  storeId = store.id
  branchId = branch.id
  productId = product.id
  lowVariantId = low
  lotVariantId = middle
  highVariantId = high
})

afterAll(async () => {
  await cleanup()
})

describe('the approval takes the stock row before the lot and the report', () => {
  for (const type of ['PERDIDA_TOTAL', 'RENOVADO'] as const) {
    it(`${type}: while it waits for the stock row it holds neither the lot nor the report, and then it finishes`, async () => {
      await resetLots()
      const lot = await setLots(lotVariantId)
      const adjustment = await report(lot.id, type)

      const { helperOutcome, nowait, approvalOutcome } = await approveWhileStockRowIsHeld(adjustment.id, lot.id, type)

      expect(helperOutcome).toBe('done')
      // Before A10 the approval had already updated the lot here: the NOWAIT on it failed (55P03)
      expect(nowait).toEqual({ lot: null, report: null })
      expect(approvalOutcome).toBeNull()
      expect((await prisma.batchAdjustment.findUniqueOrThrow({ where: { id: adjustment.id } })).status).toBe('APPROVED')
      const { stock, lots } = await stockAndLots(lotVariantId)
      expect(stock).toBe(lots)
    })
  }
})

describe('an approval and a POS sale of several variants at the same time', () => {
  it('ten rounds: both always succeed, and stock equals the lots in every variant', async () => {
    const types: ReportType[] = ['PERDIDA_TOTAL', 'RENOVADO', 'CORRECCION_CANTIDAD']

    for (let round = 0; round < 10; round++) {
      await resetLots()
      const otherVariantId = round % 2 === 0 ? lowVariantId : highVariantId
      const lot = await setLots(lotVariantId)
      await setLots(otherVariantId)
      const type = types[round % types.length]
      const adjustment = await report(lot.id, type)

      const results = await Promise.allSettled([approve(adjustment.id, type), sell([otherVariantId, lotVariantId])])

      // No deadlock (40P01 / P2034) nor any other error on either side
      const outcomes = results.map((result) => (result.status === 'fulfilled' ? 'ok' : String((result.reason as Error)?.message)))
      expect({ round, type, outcomes }).toEqual({ round, type, outcomes: ['ok', 'ok'] })
      for (const variantId of [lotVariantId, otherVariantId]) {
        const { stock, lots } = await stockAndLots(variantId)
        expect({ round, variantId, stock }).toEqual({ round, variantId, stock: lots })
      }
    }
  })
})
