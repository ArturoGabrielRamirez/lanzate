"use server";

import { requireAuth } from "@/features/auth/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants/messages";
import { getStoreInventoryService } from "@/features/products/services/get-store-inventory.service";
import { requireStoreAccessForAction } from "@/features/stores/services/require-store-access.service";

/**
 * Get Store Inventory Server Action
 *
 * Retrieves all product variants for a store with their inventory across all branches.
 * Also returns the list of branches for the store.
 *
 * Requires the caller to belong to the store — this had no auth/access
 * check at all before, exposing exact stock per branch/variant for any
 * store to anyone (docs/account-store-branch-lifecycle.md §7, categoría C).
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
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await requireStoreAccessForAction(storeId, dbUser.id);

    const result = await getStoreInventoryService(storeId);
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_FETCHED, result);
  });
}
