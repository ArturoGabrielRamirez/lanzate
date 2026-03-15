"use server";

import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants/messages";
import { getStoreInventoryService } from "@/features/products/services/get-store-inventory.service";

/**
 * Get Store Inventory Server Action
 *
 * Retrieves all product variants for a store with their inventory across all branches.
 * Also returns the list of branches for the store.
 *
 * @param storeId - The store ID to fetch inventory for
 * @returns ServerResponse with variants and branches
 *
 * @example
 * ```tsx
 * const result = await getStoreInventoryAction('store-id');
 * if (!result.hasError && result.payload) {
 *   console.log('Variants:', result.payload.variants);
 *   console.log('Branches:', result.payload.branches);
 * }
 * ```
 */
export async function getStoreInventoryAction(storeId: string) {
  return actionWrapper(async () => {
    const result = await getStoreInventoryService(storeId);
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_FETCHED, result);
  });
}
