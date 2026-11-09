import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { updateInventoryData } from '@/features/products/data/update-inventory.data';
import type { UpdateInventoryInput } from '@/features/products/types/product.types';
import { prisma } from '@/lib/prisma';

/**
 * Business logic for inventory updates
 * - Verifies the branch belongs to the same store as the variant (the
 *   caller resolves storeId from the variant and passes it here — see
 *   update-inventory.action.ts). Without this, two variant/branch rows
 *   whose stores happen to share the same owner but are different stores
 *   could be paired together; it's not enough to check each belongs to
 *   *some* store the actor is allowed in, they must belong to the SAME one
 *   (docs/account-store-branch-lifecycle.md §7, hallazgo B).
 * - Rejects the update if the variant's product has `tracksExpiry` —
 *   stock for those products must only move through ProductBatch
 *   (create-batch.service.ts), otherwise VariantInventory.quantity and
 *   SUM(ProductBatch.quantity) diverge silently. The UI already disables
 *   this field for such products, but that's client-only; this is the
 *   actual guard (docs/inventory-stock-write.md hallazgo 5 /
 *   docs/branch-delete.md hallazgo #95).
 * - Updates or creates inventory record. If `input.expectedUpdatedAt` is
 *   present, the write is conditioned on it (optimistic locking) and throws
 *   INVENTORY_CONFLICT if someone else wrote this row in the meantime —
 *   see updateInventoryData (docs/inventory-stock-write.md hallazgo 8).
 *
 * Store access (owner or employee with can_manage_stock) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized.
 */
export async function updateInventoryService(
  input: UpdateInventoryInput,
  storeId: string
) {
  const [branch, variant] = await Promise.all([
    prisma.branch.findUnique({
      where: { id: input.branchId, deletedAt: null },
      select: { storeId: true },
    }),
    prisma.productVariant.findUnique({
      where: { id: input.variantId },
      select: { deletedAt: true, product: { select: { tracksExpiry: true } } },
    }),
  ]);

  if (!branch) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  if (branch.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  // Archived ("Eliminar variante" with sales): its stock went to 0 and stays there
  if (variant?.deletedAt) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_ARCHIVED);
  }

  if (variant?.product.tracksExpiry) {
    throw new Error(PRODUCT_ERROR_MESSAGES.STOCK_MANAGED_BY_EXPIRY);
  }

  // Update or create inventory record
  return await updateInventoryData(input);
}
