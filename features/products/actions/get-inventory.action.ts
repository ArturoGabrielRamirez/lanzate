"use server";

import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { PRODUCT_SUCCESS_MESSAGES } from "@/features/products/constants/messages";
import { getInventoryData } from "@/features/products/data/get-inventory.data";

/**
 * Get Inventory Server Action
 *
 * Retrieves inventory record for a specific variant at a specific branch.
 *
 * @param variantId - The variant ID
 * @param branchId - The branch ID
 * @returns ServerResponse with inventory data
 */
export async function getInventoryAction(variantId: string, branchId: string) {
  return actionWrapper(async () => {
    const inventory = await getInventoryData(variantId, branchId);
    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.INVENTORY_FETCHED, inventory);
  });
}
