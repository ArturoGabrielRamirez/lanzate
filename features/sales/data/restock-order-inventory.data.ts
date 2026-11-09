import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { restockBatchInventory } from '@/features/product-expiry/utils/deduct-batch-inventory-fifo'
import { isStockTracked } from '@/features/products/utils/is-stock-tracked'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { applyVariantInventoryDeltasData } from '@/features/sales/data/apply-variant-inventory-deltas.data'
import { lockVariantInventoriesData } from '@/features/sales/data/lock-variant-inventories.data'
import type { RestockOrderInventoryInput } from '@/features/sales/types'
import type { StockWarning } from '@/features/sales/types/order-stock.types'
import { createOrderEventData } from '@/features/sales/utils/create-order-event-data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { variantBranchKey } from '@/features/sales/utils/variant-branch-key'
import { lockBranchesForStockData } from '@/features/stores/data/lock-branches-for-stock.data'


type Tx = PrismaTransactionClient | PrismaClient

/**
 * Restock Order Inventory (data layer)
 *
 * Puts back into stock what an order item actually took out (point 11):
 * - Cap per OrderItem: `deducted − already restocked`. "Deducted" comes from its
 *   SALE_DEDUCT movements (deductOrderStockData writes one per item), so an
 *   order that never deducted stock — pay later, quote, seña — restocks nothing
 *   when cancelled. "Already restocked" sums any prior CANCEL_RESTOCK or
 *   RETURN_RESTOCK of the item, so repeated refunds or refund + cancel never
 *   restock twice (docs/inventory-cancel-refund.md, hallazgos 1 y 2).
 * - Back to the branch the units were deducted at (read from the movement) —
 *   unless it was archived since (M12): then to `returnBranchId`, required.
 * - Products that track expiry: units go back to the lots they came from
 *   (restockBatchInventory, negative BatchConsumption rows), so stock keeps
 *   matching SUM(lots).
 *
 * - A variant archived since ("Eliminar variante" on a variant with sales) gets
 *   nothing back: archiving took its stock to 0 and it can't be sold, so the
 *   units would sit there forever. The order gets a stock note instead
 *   (ARCHIVED_VARIANT_NOT_RESTOCKED, NOTE_ADDED event) — the same rule for
 *   cancelling, the panel refund and Mercado Pago's (which can't fail: the
 *   money is already back). sales-bajo-archived-variant-stock.md.
 *
 * Orders from before point 11 have SALE_DEDUCT movements without orderItemId;
 * their per-variant total is spread over the order's items of that variant.
 *
 * Round trips (audit A3): stock rows are created if missing, locked, updated
 * and their movements written for all items at once; only expiry-tracked lots
 * are restocked item by item.
 */
export async function restockOrderInventoryData(
  input: RestockOrderInventoryInput & { tx: Tx }
): Promise<void> {
  const { tx, orderId, items, createdByUserId, orderRefundId, returnBranchId } = input
  const movementType = orderRefundId ? 'RETURN_RESTOCK' : 'CANCEL_RESTOCK'

  const candidateItems = items.filter(
    (item): item is typeof item & { variantId: string } => item.variantId !== null
  )

  if (candidateItems.length === 0) return

  // Serializes concurrent restock attempts on the same order (e.g. two
  // partial refunds, or a refund racing a cancellation) so the cumulative
  // check below always sees the other transaction's committed movements
  // instead of a stale pre-commit snapshot.
  await tx.$executeRaw(Prisma.sql`SELECT 1 FROM orders WHERE id = ${orderId} FOR UPDATE`)

  const movements = await tx.inventoryMovement.findMany({
    where: { orderId, type: { in: ['SALE_DEDUCT', 'CANCEL_RESTOCK', 'RETURN_RESTOCK'] } },
    select: { type: true, orderItemId: true, variantId: true, branchId: true, quantityDelta: true },
  })

  const deductedByItem = new Map<string, { quantity: number; branchId: string }>()
  const legacyByVariant = new Map<string, { quantity: number; branchId: string }>()
  const restockedByItem = new Map<string, number>()

  for (const movement of movements) {
    if (movement.type === 'SALE_DEDUCT') {
      const target = movement.orderItemId ? deductedByItem : legacyByVariant
      const key = movement.orderItemId ?? movement.variantId
      const entry = target.get(key) ?? { quantity: 0, branchId: movement.branchId }
      entry.quantity += -movement.quantityDelta
      target.set(key, entry)
    } else if (movement.orderItemId) {
      restockedByItem.set(movement.orderItemId, (restockedByItem.get(movement.orderItemId) ?? 0) + movement.quantityDelta)
    }
  }

  // Legacy orders: spread each variant's deduction over the order's items of that variant
  if (legacyByVariant.size > 0) {
    const orderItems = await tx.orderItem.findMany({
      where: { orderId },
      select: { id: true, variantId: true, quantity: true },
      orderBy: { createdAt: 'asc' },
    })
    for (const orderItem of orderItems) {
      const legacy = orderItem.variantId ? legacyByVariant.get(orderItem.variantId) : undefined
      if (!legacy || legacy.quantity <= 0 || deductedByItem.has(orderItem.id)) continue
      const quantity = Math.min(orderItem.quantity, legacy.quantity)
      deductedByItem.set(orderItem.id, { quantity, branchId: legacy.branchId })
      legacy.quantity -= quantity
    }
  }

  // The branches first, in the order every stock writer uses
  // (sales-bajo-stock-lock-order.md): every branch this order deducted at, and
  // the one units of a closed branch go back to. A transfer or a branch close
  // at the same instant goes first or waits — this used to hold the stock rows
  // and ask for the branch when writing the movements (deadlock).
  const stockBranchIds = Array.from(deductedByItem.values(), (deducted) => deducted.branchId)
  if (returnBranchId) stockBranchIds.push(returnBranchId)
  await lockBranchesForStockData(tx as PrismaTransactionClient, stockBranchIds)

  const variantIds = Array.from(new Set(candidateItems.map((item) => item.variantId))).sort()
  // FOR KEY SHARE: an archive at the same instant (FOR UPDATE on the variant)
  // either commits first and is seen below, or waits for this restock and then
  // takes these units to 0 with its own adjustment. Doesn't block edits or sales.
  await tx.$executeRaw(Prisma.sql`SELECT 1 FROM product_variants WHERE id IN (${Prisma.join(variantIds)}) ORDER BY id FOR KEY SHARE`)
  const variants = await tx.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { product: { select: { trackInventory: true, tracksExpiry: true } } },
  })
  const variantById = new Map(variants.map((v) => [v.id, v]))

  // Lines of an archived variant that had something left to put back
  const skippedArchived: { orderItemId: string; quantity: number }[] = []

  // What each item puts back, in variant order (the lock order every stock writer uses)
  const restocks = [...candidateItems]
    .sort((a, b) => a.variantId.localeCompare(b.variantId))
    .flatMap((item) => {
      const variant = variantById.get(item.variantId)
      if (!variant || !isStockTracked({ productTrackInventory: variant.product.trackInventory, variantTrackInventory: variant.trackInventory })) return []

      const deducted = deductedByItem.get(item.orderItemId)
      if (!deducted) return []

      // `item.quantity` is what THIS call restocks (a refund may return part of a line),
      // capped by what the sale deducted minus what earlier refunds/cancellations put back
      const remaining = Math.min(item.quantity, deducted.quantity - (restockedByItem.get(item.orderItemId) ?? 0))
      if (remaining <= 0) return []

      if (variant.deletedAt) {
        skippedArchived.push({ orderItemId: item.orderItemId, quantity: remaining })
        return []
      }

      return [{ item, branchId: deducted.branchId, archivedBranchId: null as string | null, remaining, tracksExpiry: variant.product.tracksExpiry }]
    })

  await noteArchivedVariantsNotRestocked(tx, orderId, createdByUserId, skippedArchived)

  if (restocks.length === 0) return

  // Units deducted at a branch archived since (M12) don't go back there, where
  // nobody can see or sell them: they go to the branch chosen in the refund
  // dialog, and the movement remembers where the sale was
  const archivedBranches = await tx.branch.findMany({
    where: { id: { in: [...new Set(restocks.map((r) => r.branchId))] }, deletedAt: { not: null } },
    select: { id: true },
  })
  if (archivedBranches.length > 0) {
    if (!returnBranchId) throw new PosOrderError(ORDER_ERROR_MESSAGES.RETURN_BRANCH_REQUIRED)
    const archivedIds = new Set(archivedBranches.map((b) => b.id))
    for (const restock of restocks) {
      if (!archivedIds.has(restock.branchId)) continue
      restock.archivedBranchId = restock.branchId
      restock.branchId = returnBranchId
    }
  }

  const pairKeys = new Map<string, { variantId: string; branchId: string }>()
  for (const { item, branchId } of restocks) pairKeys.set(variantBranchKey(item.variantId, branchId), { variantId: item.variantId, branchId })
  const pairs = Array.from(pairKeys.values())

  // A row deleted since the sale is recreated at 0 before locking, so the update below finds it
  await tx.variantInventory.createMany({
    data: pairs.map((pair) => ({ ...pair, quantity: 0 })),
    skipDuplicates: true,
  })
  await lockVariantInventoriesData(tx, pairs)
  await applyVariantInventoryDeltasData(
    tx,
    restocks.map(({ item, branchId, remaining }) => ({ variantId: item.variantId, branchId, delta: remaining })),
  )

  for (const { item, branchId, remaining, tracksExpiry } of restocks) {
    if (tracksExpiry) {
      // Only into lots that are at that branch now — units with no lot there stay as stock without a lot
      await restockBatchInventory({ orderItemId: item.orderItemId, quantity: remaining, branchId, tx: tx as PrismaTransactionClient })
    }
  }

  await tx.inventoryMovement.createMany({
    data: restocks.map(({ item, branchId, archivedBranchId, remaining }) => ({
      variantId: item.variantId,
      branchId,
      ...(archivedBranchId ? { metadata: { archivedBranchId } } : {}),
      type: movementType,
      quantityDelta: remaining,
      orderId,
      orderItemId: item.orderItemId,
      orderRefundId,
      createdByUserId,
    })),
  })
}

/**
 * The stock note on the order for the lines of archived variants that didn't
 * go back to stock (shown in "Avisos de stock de esta venta").
 */
async function noteArchivedVariantsNotRestocked(
  tx: Tx,
  orderId: string,
  createdByUserId: string | null,
  skipped: { orderItemId: string; quantity: number }[],
): Promise<void> {
  if (skipped.length === 0) return

  const orderItems = await tx.orderItem.findMany({
    where: { id: { in: skipped.map((s) => s.orderItemId) } },
    select: { id: true, productNameSnapshot: true, variantNameSnapshot: true },
  })
  const nameById = new Map(orderItems.map((i) => [
    i.id,
    i.variantNameSnapshot ? `${i.productNameSnapshot} (${i.variantNameSnapshot})` : i.productNameSnapshot,
  ]))

  const stockWarnings: StockWarning[] = skipped.map(({ orderItemId, quantity }) => ({
    code: 'ARCHIVED_VARIANT_NOT_RESTOCKED',
    productName: nameById.get(orderItemId) ?? '',
    quantity,
  }))

  await tx.orderEvent.create({
    data: createOrderEventData(orderId, createdByUserId, {
      eventType: 'NOTE_ADDED',
      message: 'Units of an archived variant were not returned to stock.',
      metadata: { stockWarnings },
    }),
  })
}
