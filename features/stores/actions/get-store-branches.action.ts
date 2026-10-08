"use server";

import { actionWrapper } from "@/features/global/utils/action-wrapper";
import { formatSuccess } from "@/features/global/utils/format-response";
import { getStoreBranchesData } from "@/features/stores/data/get-store-branches.data";
import type { SerializedBranch } from "@/features/stores/types/branch";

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
    const serialized: SerializedBranch[] = branches.map((b) => ({
      ...b,
      deliveryFlatRate: b.deliveryFlatRate !== null ? Number(b.deliveryFlatRate) : null,
      deliveryFreeAbove: b.deliveryFreeAbove !== null ? Number(b.deliveryFreeAbove) : null,
    }));
    return formatSuccess("stores.success.branchesFetched", serialized);
  });
}
