"use server";

import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { getStoreBranchesData } from "@/features/stores/data/get-store-branches.data";

/**
 * Get Store Branches Server Action
 *
 * Retrieves all branches for a store.
 *
 * @param storeId - The store ID to fetch branches for
 * @returns ServerResponse with array of branches
 */
export async function getStoreBranchesAction(storeId: string) {
  return actionWrapper(async () => {
    const branches = await getStoreBranchesData(storeId);
    return formatSuccess("stores.success.branchesFetched", branches);
  });
}
