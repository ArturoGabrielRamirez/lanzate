import { Prisma } from '@prisma/client';

import type { PrismaTransactionClient } from '@/features/global/types';

import type { PrismaClient } from '@prisma/client';

/**
 * Locks the variant_inventory row (if it exists) for the duration of the
 * caller's transaction, so a concurrent reservation/deduction on the same
 * variant+branch waits instead of reading a pre-write quantity. Locking a
 * row that doesn't exist yet is a no-op — nothing to race on in that case,
 * the quantity-vs-requested check below already handles it as 0 available.
 * Mirrors `lockVariantInventoryRow` in create-storefront-order.data.ts, the
 * only other caller of a POS-style stock check.
 */
async function lockVariantInventoryRow(
  variantId: string,
  branchId: string,
  tx: PrismaTransactionClient | PrismaClient
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM variant_inventory WHERE variant_id = ${variantId} AND branch_id = ${branchId} FOR UPDATE`
  );
}

/**
 * Validate Variant Availability Data
 *
 * Checks if variant has sufficient stock for requested quantity at specific branch.
 * Only validates if variant's product has `trackInventory: true`.
 *
 * Must be called within a transaction — takes a row-level `FOR UPDATE` lock on
 * variant_inventory before reading, so the read is consistent across concurrent
 * callers (two POS reservations, or a POS reservation racing a storefront order
 * on the same variant+branch) instead of both reading the same pre-write
 * quantity and both succeeding (docs/inventory-sale-deduction.md hallazgo 1).
 * The lock is held until the caller's transaction commits, which is also what
 * serializes the InventoryReservation INSERT that follows this call.
 *
 * @param variantId - Variant ID to check
 * @param requestedQuantity - Quantity requested
 * @param branchId - Branch ID to check inventory for (specific branch, not assumed main)
 * @param tx - Prisma transaction client
 * @throws Error - "Insufficient stock for variant {variantId}" if stock < requested
 * @throws Error - Variant not found
 */
export async function validateVariantAvailabilityData(
  variantId: string,
  requestedQuantity: number,
  branchId: string,
  tx: PrismaTransactionClient | PrismaClient
): Promise<void> {
  // Fetch variant with product's trackInventory flag
  const variant = await tx.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: {
        select: { trackInventory: true },
      },
    },
  });

  if (!variant) {
    throw new Error(`Variant not found: ${variantId}`);
  }

  // Skip validation if inventory tracking disabled
  if (!variant.product.trackInventory) {
    return;
  }

  // Lock first so the read below is consistent across concurrent callers
  await lockVariantInventoryRow(variantId, branchId, tx);

  // Check inventory for variant at specific branch
  const inventory = await tx.variantInventory.findUnique({
    where: {
      variantId_branchId: {
        variantId,
        branchId,
      },
    },
  });

  // No inventory record = stock is 0
  const availableStock = inventory?.quantity ?? 0;

  if (availableStock < requestedQuantity) {
    throw new Error(
      `Insufficient stock for variant ${variantId} at branch ${branchId}. Available: ${availableStock}, Requested: ${requestedQuantity}`
    );
  }
}
