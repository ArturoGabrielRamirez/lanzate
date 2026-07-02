import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data'
import { prisma } from '@/lib/prisma'

type TxOrClient = PrismaTransactionClient | PrismaClient

/**
 * Computes available quantity for a variant at a branch using the given
 * Prisma client (or transaction client). Called internally by both the
 * standalone helper and the order-creation transaction (after locking).
 */
export async function computeAvailableQuantity(
  variantId: string,
  branchId: string,
  tx: TxOrClient
): Promise<number> {
  const variant = await tx.productVariant.findUnique({
    where: { id: variantId },
    include: { product: { select: { trackInventory: true } } },
  })

  if (!variant) return 0

  // When inventory is not tracked the product is always available.
  if (!variant.product.trackInventory) return 9999

  // Acquire a row-lock so concurrent reads within the same transaction see
  // a consistent view of stock before any write occurs.
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`
  )

  const inventory = await tx.variantInventory.findUnique({
    where: { variantId_branchId: { variantId, branchId } },
    select: { quantity: true },
  })

  const reserved = await sumActiveReservedQuantity(tx, variantId, branchId)

  return Math.max(0, (inventory?.quantity ?? 0) - reserved)
}

/**
 * Get Available Quantity Data
 *
 * Returns the number of units currently available for reservation at a given
 * branch. Runs inside its own read transaction.
 *
 * Returns 0    — variant not found or all stock reserved.
 * Returns 9999 — product does not track inventory (unlimited).
 */
export async function getAvailableQuantityData(
  variantId: string,
  branchId: string
): Promise<number> {
  return prisma.$transaction(async (tx) =>
    computeAvailableQuantity(variantId, branchId, tx)
  )
}
