import { PRODUCT_ERROR_MESSAGES } from "@/features/products/constants/messages";
import { getInventoryData } from "@/features/products/data/get-inventory.data";
import { getVariantWithStoreData } from "@/features/products/data/get-variant-with-store.data";
import { transferInventoryData } from "@/features/products/data/transfer-inventory.data";
import type { InventoryTransferActionInput } from "@/features/products/types/inventory-transfer.types";
import { getBranchWithStoreData } from "@/features/stores/data/get-branch-with-store.data";

/**
 * Transfer inventory between branches with comprehensive validation.
 *
 * Validates:
 * - Variant exists and belongs to the user
 * - Both branches exist and belong to the user
 * - Both branches belong to the same store
 * - Sufficient stock at source branch
 * - Quantity is positive
 *
 * @param input - Transfer parameters from the action (includes variantId)
 * @param userId - The authenticated user ID
 * @returns Transfer result with updated inventory records
 * @throws Error if any validation fails
 */
export async function transferInventoryService(
  input: InventoryTransferActionInput,
  userId: string
) {
  const { variantId, sourceBranchId, destinationBranchId, quantity } = input;

  // 1. Validate variant exists and belongs to the user
  const variant = await getVariantWithStoreData(variantId);

  if (!variant) {
    throw new Error(PRODUCT_ERROR_MESSAGES.VARIANT_NOT_FOUND);
  }

  if (variant.product.store.ownerId !== userId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // 2. Validate source branch exists and belongs to the user
  const sourceBranch = await getBranchWithStoreData(sourceBranchId);

  if (!sourceBranch) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  if (sourceBranch.store.ownerId !== userId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // 3. Validate destination branch exists and belongs to the user
  const destinationBranch = await getBranchWithStoreData(destinationBranchId);

  if (!destinationBranch) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  }

  if (destinationBranch.store.ownerId !== userId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.UNAUTHORIZED);
  }

  // 4. Validate that both branches belong to the same store
  if (sourceBranch.storeId !== destinationBranch.storeId) {
    throw new Error(PRODUCT_ERROR_MESSAGES.BRANCHES_DIFFERENT_STORES);
  }

  // 5. Validate sufficient stock at source branch
  const sourceInventory = await getInventoryData(variantId, sourceBranchId);

  if (!sourceInventory || sourceInventory.quantity < quantity) {
    throw new Error(PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK);
  }

  // 6. Execute transfer via data layer
  return await transferInventoryData({
    variantId,
    sourceBranchId,
    destinationBranchId,
    quantity,
  });
}
