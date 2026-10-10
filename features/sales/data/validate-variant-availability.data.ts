import type { PrismaTransactionClient } from '@/features/global/types';
import { validateAvailableStockData } from '@/features/storefront/orders/data/get-available-quantity.data';

import type { PrismaClient } from '@prisma/client';

/**
 * Validate Variant Availability Data
 *
 * Checks if variant has sufficient stock for requested quantity at specific
 * branch. Only validates if variant's product has `trackInventory: true`.
 * Named/located here (not in `features/storefront`) because this is the
 * POS-facing entry point documented in docs/inventory-sale-deduction.md —
 * but the actual check now delegates to `validateAvailableStockData`, the
 * single shared implementation also used by storefront order creation.
 *
 * Before this delegation, this function compared the requested quantity
 * against raw `VariantInventory.quantity` without subtracting other orders'
 * active reservations, and without any row lock — a POS seña and a
 * storefront order (or two POS señas) could both read the same pre-write
 * quantity and both succeed, overselling the same units
 * (docs/inventory-sale-deduction.md hallazgos 1, 2, 5).
 *
 * Must be called within a transaction — `validateAvailableStockData` takes a
 * row-level `FOR UPDATE` lock on variant_inventory (via `computeAvailableQuantity`)
 * before reading, held until the caller's transaction commits, which is also
 * what serializes the InventoryReservation INSERT that follows this call.
 *
 * @param variantId - Variant ID to check
 * @param requestedQuantity - Quantity requested
 * @param branchId - Branch ID to check inventory for (specific branch, not assumed main)
 * @param tx - Prisma transaction client
 * @throws Error - "Insufficient stock for variant {variantId}" if available < requested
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

  await validateAvailableStockData(variantId, branchId, requestedQuantity, tx);
}
