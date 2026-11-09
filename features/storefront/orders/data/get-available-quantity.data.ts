import { Prisma, type PrismaClient } from '@prisma/client'

import type { PrismaTransactionClient } from '@/features/global/types'
import { getUnsellableBatchQuantitiesData } from '@/features/product-expiry/data/get-unsellable-batch-quantities.data'
import { computeSellableStock } from '@/features/product-expiry/utils/plan-batch-movements'
import { ORDER_ERROR_MESSAGES } from '@/features/sales/constants/messages'
import { sumActiveReservedQuantity } from '@/features/sales/data/sum-active-reserved-quantity.data'
import { PosOrderError } from '@/features/sales/utils/pos-order-error'
import { prisma } from '@/lib/prisma'

type TxOrClient = PrismaTransactionClient | PrismaClient

/**
 * Is Variant Inventory Tracked
 *
 * Single shared "does trackInventory=false mean unlimited stock for this
 * variant?" check. Before this helper, the same `product.trackInventory`
 * lookup existed independently in three places with three different ways
 * of expressing "unlimited" (POS paid: `continue` skipping the deduction
 * block entirely; POS seña: early `return` before reading inventory;
 * storefront: a literal `9999` inside `computeAvailableQuantity` below, now
 * `Infinity`) —
 * same rule, three implementations (docs/inventory-availability.md hallazgo 5).
 *
 * `computeAvailableQuantity` does NOT use this helper — it already fetches
 * the full variant (to also detect "variant not found") in one query, so
 * routing through this helper there would add a second round-trip to the
 * highest-traffic read path (storefront availability checks). Only callers
 * that don't already need the full variant row should use this.
 *
 * @returns true if both the product and this specific variant track
 * inventory (stock has a ceiling); false if either is off (unlimited,
 * e.g. the variant's own "Stock ilimitado" switch) or the variant doesn't exist.
 */
export async function isVariantInventoryTracked(
  variantId: string,
  tx: TxOrClient
): Promise<boolean> {
  const variant = await tx.productVariant.findUnique({
    where: { id: variantId },
    select: { trackInventory: true, product: { select: { trackInventory: true } } },
  })

  return (variant?.product.trackInventory && variant?.trackInventory) ?? false
}

/**
 * Computes available quantity for a variant at a branch using the given
 * Prisma client (or transaction client). Called internally by both the
 * standalone helper and the order-creation transaction (after locking).
 *
 * available = stock − active reservations − units in held lots − units in
 * expired lots (computeSellableStock, point 11). Held and expired units are
 * only subtracted for products that track expiry. This is what the
 * storefront and reservations (POS seña) may take; the POS can additionally
 * sell expired units with the cashier's confirmation (deductOrderStockData).
 *
 * An unlimited variant returns `Infinity`, so every comparison (`available <
 * requested`, `Math.min`) holds for any quantity. It used to be `9999`, which
 * rejected a seña or a storefront order of more than 9999 units of something
 * unlimited as "out of stock" (sales-bajo-unlimited-9999.md). No caller sends
 * this number to the browser — `Infinity` becomes `null` in JSON, so a caller
 * that ever does must translate it first.
 *
 * `options.lock` (default `true`) controls whether the `FOR UPDATE` row-lock
 * below is taken. Read-only UI paths (product detail, checkout branch
 * selector) call this via `getAvailableQuantityData` just to display a
 * number — no write follows, so locking only adds contention under load for
 * no consistency benefit. Pass `{ lock: false }` there. Paths that go on to
 * write an `InventoryReservation` in the same transaction (POS seña,
 * storefront order creation, via `validateAvailableStockData`) keep the lock
 * (docs/inventory-availability.md hallazgo 6).
 */
export async function computeAvailableQuantity(
  variantId: string,
  branchId: string,
  tx: TxOrClient,
  options: { lock?: boolean } = { lock: true }
): Promise<number> {
  const variant = await tx.productVariant.findUnique({
    where: { id: variantId },
    include: { product: { select: { trackInventory: true, tracksExpiry: true } } },
  })

  if (!variant) return 0

  // When inventory is not tracked — at the product level, or this specific
  // variant opted out via "Stock ilimitado" — it's always available.
  if (!variant.product.trackInventory || !variant.trackInventory) return Number.POSITIVE_INFINITY

  if (options.lock ?? true) {
    // Acquire a row-lock so concurrent reads within the same transaction see
    // a consistent view of stock before any write occurs.
    await tx.$executeRaw(
      Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`
    )
  }

  const inventory = await tx.variantInventory.findUnique({
    where: { variantId_branchId: { variantId, branchId } },
    select: { quantity: true },
  })

  const reserved = await sumActiveReservedQuantity(tx, variantId, branchId)
  const lots = variant.product.tracksExpiry
    ? (await getUnsellableBatchQuantitiesData([variantId], branchId, tx as PrismaTransactionClient)).get(variantId)
    : undefined

  return computeSellableStock({
    stock: inventory?.quantity ?? 0,
    reserved,
    held: lots?.held ?? 0,
    expired: lots?.expired ?? 0,
  }).available
}

/**
 * Get Available Quantity Data
 *
 * Returns the number of units currently available for reservation at a given
 * branch. Runs inside its own read transaction.
 *
 * Skips the `FOR UPDATE` row-lock (`{ lock: false }`) — this is a read-only
 * path for UI display (product detail, checkout branch selector), and the
 * transaction does nothing besides this one read, so there's nothing for the
 * lock to protect (docs/inventory-availability.md hallazgo 6).
 *
 * Returns 0    — variant not found or all stock reserved.
 * Returns Infinity — product or this variant does not track inventory (unlimited).
 */
export async function getAvailableQuantityData(
  variantId: string,
  branchId: string
): Promise<number> {
  return prisma.$transaction(async (tx) =>
    computeAvailableQuantity(variantId, branchId, tx, { lock: false })
  )
}

/**
 * Validate Available Stock Data
 *
 * Single shared "is there enough stock to reserve this?" check, used by every
 * channel that holds stock via an InventoryReservation (storefront order
 * creation, POS seña). Built directly on `computeAvailableQuantity`, so the
 * lock (`FOR UPDATE` on variant_inventory, taken inside that function) and the
 * availability math (`quantity - sum(active reservations)`) only exist in one
 * place — previously the POS path (`validateVariantAvailabilityData`) compared
 * against raw `quantity` without subtracting active reservations, while the
 * storefront path (`validateReservableStock`) took its own redundant explicit
 * lock on top of `computeAvailableQuantity`'s internal one
 * (docs/inventory-sale-deduction.md hallazgos 2, 5, 6).
 *
 * Caller must run this inside the transaction that will go on to write the
 * InventoryReservation — the lock only protects concurrent readers/writers
 * for the lifetime of that transaction.
 *
 * @throws Error - "Variant not found" if the variant doesn't exist
 * @throws PosOrderError(INSUFFICIENT_STOCK) if available < requestedQuantity
 */
export async function validateAvailableStockData(
  variantId: string,
  branchId: string,
  requestedQuantity: number,
  tx: TxOrClient
): Promise<void> {
  const available = await computeAvailableQuantity(variantId, branchId, tx)

  // computeAvailableQuantity returns 0 both when the variant doesn't exist
  // and when it exists but has no stock left — disambiguate only in the
  // case that matters (a non-zero request against zero availability).
  if (available === 0 && requestedQuantity > 0) {
    const variantCheck = await tx.productVariant.findUnique({
      where: { id: variantId },
      select: { id: true },
    })
    if (!variantCheck) {
      throw new Error(`Variant not found: ${variantId}`)
    }
  }

  if (available < requestedQuantity) {
    // Same message as a POS sale without stock (point 11), so the buyer or the
    // cashier reads which product, how many are left and how many are reserved
    const [variant, reserved] = await Promise.all([
      tx.productVariant.findUnique({ where: { id: variantId }, select: { product: { select: { name: true } } } }),
      sumActiveReservedQuantity(tx, variantId, branchId),
    ])
    throw new PosOrderError(ORDER_ERROR_MESSAGES.INSUFFICIENT_STOCK, {
      product: variant?.product.name ?? '',
      available,
      reserved,
    })
  }
}
