import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";
import { getInventoryData } from "@/features/products/data/get-inventory.data";
import { getVariantWithStoreData } from "@/features/products/data/get-variant-with-store.data";
import { transferInventoryData, transferInventoryWithBatchesData } from "@/features/products/data/transfer-inventory.data";
import type { InventoryTransferActionInput } from "@/features/products/types/inventory-transfer.types";
import { getBranchWithStoreData } from "@/features/stores/data/get-branch-with-store.data";

/**
 * Transfer inventory between branches with comprehensive validation.
 *
 * Validates:
 * - Variant exists and belongs to storeId, and isn't archived (its stock went
 *   to 0 when it was; sales-bajo-archived-variant-stock.md). The data layer
 *   re-checks it inside the transaction, against an archive at the same instant.
 * - Both branches exist and belong to storeId (not just "belong to *some*
 *   store the caller can access" — each is checked against the exact same
 *   storeId, so a variant from one store can't be paired with a branch
 *   from a different store the same owner happens to also run; this used
 *   to only compare sourceBranch.storeId === destinationBranch.storeId,
 *   never cross-checking the variant against either one)
 * - Sufficient stock at source branch
 * - Quantity is positive
 *
 * If the variant's product has `tracksExpiry: true`, delegates to
 * transferInventoryWithBatchesData instead of transferInventoryData — the
 * plain path only moves the VariantInventory counter, which would leave
 * ProductBatch (and therefore expiry alerts/FIFO deduction) pointing at the
 * source branch for stock that physically moved (docs/branch-delete.md
 * #96).
 *
 * Store access (owner or employee with can_manage_stock) is verified by
 * the caller via requireStoreAccessForAction — this service trusts storeId
 * is already authorized.
 *
 * @param input - Transfer parameters from the action (includes variantId)
 * @param storeId - The store all three (variant, source branch, destination
 *   branch) must belong to
 * @param createdByUserId - Who is performing the transfer, recorded on the
 *   InventoryMovement rows created by the data layer
 *   (docs/inventory-branch-transfer.md hallazgo 4)
 * @returns Transfer result with updated inventory records
 * @throws Error if any validation fails
 */
export async function transferInventoryService(
  input: InventoryTransferActionInput,
  storeId: string,
  createdByUserId: string | null
) {
  const { variantId, sourceBranchId, destinationBranchId, quantity } = input;

  // 1. Validate variant exists and belongs to storeId
  const variant = await getVariantWithStoreData(variantId);

  if (!variant) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
  }

  if (variant.product.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
  }

  if (variant.deletedAt) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_ARCHIVED);
  }

  // 2. Validate source branch exists and belongs to storeId
  const sourceBranch = await getBranchWithStoreData(sourceBranchId);

  if (!sourceBranch) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  if (sourceBranch.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  // 3. Validate destination branch exists and belongs to storeId
  const destinationBranch = await getBranchWithStoreData(destinationBranchId);

  if (!destinationBranch) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  if (destinationBranch.storeId !== storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  // 4. Validate sufficient stock at source branch
  const sourceInventory = await getInventoryData(variantId, sourceBranchId);

  if (!sourceInventory || sourceInventory.quantity < quantity) {
    throw new Error(PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK);
  }

  // 5. Execute transfer via data layer — batch-aware when the product
  // tracks expiry, so ProductBatch moves along with VariantInventory.
  if (variant.product.tracksExpiry) {
    return await transferInventoryWithBatchesData({
      variantId,
      sourceBranchId,
      destinationBranchId,
      quantity,
      productId: variant.productId,
      storeId: variant.product.storeId,
      createdByUserId,
    });
  }

  return await transferInventoryData({
    variantId,
    sourceBranchId,
    destinationBranchId,
    quantity,
    createdByUserId,
  });
}
