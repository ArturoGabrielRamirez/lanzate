import type { PrismaTransactionClient } from '@/features/global/types';

import type { PrismaClient } from '@prisma/client';


/**
 * Validate Variant Availability Data
 *
 * Checks if variant has sufficient stock for requested quantity at specific branch.
 * Only validates if variant's product has `trackInventory: true`.
 *
 * Must be called within transaction to prevent race conditions (TOCTOU).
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
