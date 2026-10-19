import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import type { RestockOrderInventoryInput } from '@/features/sales/types'


type Tx = PrismaTransactionClient | PrismaClient

export async function restockOrderInventoryData(
  input: RestockOrderInventoryInput & { tx: Tx }
): Promise<void> {
  const { tx, orderId, items, createdByUserId, orderRefundId } = input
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

  // Idempotency cap: how much of each OrderItem was already restocked by
  // ANY prior restock movement, regardless of type (CANCEL_RESTOCK or
  // RETURN_RESTOCK) or which refund created it. Scoping this per order item
  // instead of per (orderId|orderRefundId, type) is what prevents repeated
  // partial refunds, or a refund followed by a cancellation, from restocking
  // the same sold units more than once (docs/inventory-cancel-refund.md,
  // hallazgos 1 y 2).
  const orderItemIds = candidateItems.map((item) => item.orderItemId)

  const alreadyRestocked = await tx.inventoryMovement.groupBy({
    by: ['orderItemId'],
    where: {
      orderItemId: { in: orderItemIds },
      type: { in: ['CANCEL_RESTOCK', 'RETURN_RESTOCK'] },
    },
    _sum: { quantityDelta: true },
  })

  const restockedByItem = new Map(
    alreadyRestocked.map((row) => [row.orderItemId as string, row._sum.quantityDelta ?? 0])
  )

  const variantIds = Array.from(new Set(candidateItems.map((item) => item.variantId)))

  const variants = await tx.productVariant.findMany({
    where: { id: { in: variantIds } },
    include: { product: { select: { trackInventory: true, tracksExpiry: true } } },
  })

  const trackMap = new Map(variants.map((v) => [v.id, v.product.trackInventory && v.trackInventory]))

  // Known gap, documented and accepted (docs/inventory-cancel-refund.md hallazgo 4):
  // this function only ever increments VariantInventory, never ProductBatch. A unit
  // sold from a near-expiry batch (FEFO, see deductBatchInventoryFifo) that gets
  // restocked here reappears in the general count but isn't tied back to any batch
  // or expiry date. Synthesizing a ProductBatch row here would require inventing an
  // expiry date for a batch we have no record of (InventoryMovement doesn't track
  // which batch(es) a sale consumed) — worse than no batch at all, since a fabricated
  // date can make expired stock look fresh or vice versa. Same tradeoff already
  // accepted in the opposite drift direction, see deduct-batch-inventory-fifo.ts and
  // docs/branch-delete.md hallazgo #97. We only log for visibility, same rationale as
  // the FIFO deduction warnings below.
  const expiryMap = new Map(variants.map((v) => [v.id, v.product.tracksExpiry]))

  // Group by (variantId, branchId) for the VariantInventory increment (that
  // table is keyed by that pair), but keep one InventoryMovement per order
  // item so the next restock attempt can cap against it individually.
  const quantitiesByKey = new Map<
    string,
    { variantId: string; branchId: string; quantity: number }
  >()
  const movementsToCreate: Array<{
    variantId: string
    branchId: string
    orderItemId: string
    quantity: number
  }> = []

  for (const item of candidateItems) {
    if (!trackMap.get(item.variantId)) continue

    const remaining = item.quantity - (restockedByItem.get(item.orderItemId) ?? 0)
    if (remaining <= 0) continue

    if (expiryMap.get(item.variantId)) {
      // Non-fatal, does not block the restock: VariantInventory still goes up correctly,
      // only ProductBatch traceability is lost for this quantity. See comment above.
      console.warn(
        '[ProductBatch] Restocking variant with tracksExpiry without updating ProductBatch',
        item.variantId,
        '— branch',
        item.branchId,
        '— quantity',
        remaining,
      )
    }

    const key = `${item.variantId}_${item.branchId}`
    const current = quantitiesByKey.get(key)
    quantitiesByKey.set(key, {
      variantId: item.variantId,
      branchId: item.branchId,
      quantity: (current?.quantity ?? 0) + remaining,
    })

    movementsToCreate.push({
      variantId: item.variantId,
      branchId: item.branchId,
      orderItemId: item.orderItemId,
      quantity: remaining,
    })
  }

  if (quantitiesByKey.size === 0) return

  for (const { variantId, branchId, quantity } of quantitiesByKey.values()) {
    await tx.variantInventory.upsert({
      where: { variantId_branchId: { variantId, branchId } },
      create: { variantId, branchId, quantity },
      update: { quantity: { increment: quantity } },
    })
  }

  for (const movement of movementsToCreate) {
    await tx.inventoryMovement.create({
      data: {
        variantId: movement.variantId,
        branchId: movement.branchId,
        type: movementType,
        quantityDelta: movement.quantity,
        orderId,
        orderItemId: movement.orderItemId,
        orderRefundId,
        createdByUserId,
      },
    })
  }
}
