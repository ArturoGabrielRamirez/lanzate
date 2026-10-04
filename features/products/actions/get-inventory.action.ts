"use server";

import { requireAuth } from "@/features/auth/utils";
import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants/messages";
import { getInventoryData } from "@/features/products/data/get-inventory.data";
import { getBranchWithStoreData } from "@/features/stores/data/get-branch-with-store.data";
import { requireStoreAccessForAction } from "@/features/stores/services/require-store-access.service";

/**
 * Get Inventory Server Action
 *
 * Retrieves inventory record for a specific variant at a specific branch.
 *
 * Resolves the branch's storeId internally (never trusts a storeId the
 * caller could pass) and requires the caller to actually belong to that
 * store — this used to have no auth/access check at all, exposing exact
 * stock levels for any branch to anyone (docs/account-store-branch-lifecycle.md
 * §7, categoría C).
 *
 * @param variantId - The variant ID
 * @param branchId - The branch ID
 * @returns ServerResponse with inventory data
 */
export async function getInventoryAction(variantId: string, branchId: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const branch = await getBranchWithStoreData(branchId, true);
    if (!branch) {
      throw new Error(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
    }

    await requireStoreAccessForAction(branch.storeId, dbUser.id);

    const inventory = await getInventoryData(variantId, branchId);
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_FETCHED, inventory);
  });
}
