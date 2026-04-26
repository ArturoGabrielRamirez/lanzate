/**
 * Update Branch Service
 *
 * Business logic for updating an existing branch within a store.
 * - Verifies store ownership before allowing the update.
 * - Calls the data layer to persist the branch changes.
 *
 * @param branchId - The ID of the branch to update
 * @param storeId - The store ID to verify ownership
 * @param input - The fields to update
 * @param userId - The ID of the user performing the update
 * @returns The updated branch record
 * @throws Error if store ownership check fails
 *
 * @example
 * const branch = await updateBranchService('branch-123', 'store-456', {
 *   name: 'Updated Branch Name',
 * }, 'user-789');
 */
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData, updateBranchData } from '@/features/stores/data';
import type { Branch } from '@/features/stores/types/branch';
import type { UpdateBranchDataInput } from '@/features/stores/types/data';

export async function updateBranchService(
    branchId: string,
    storeId: string,
    input: UpdateBranchDataInput,
    userId: string
): Promise<Branch> {
    const ownedStore = await getOwnedStoreByIdData(storeId, userId);

    if (!ownedStore) {
        throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const branch = await updateBranchData(branchId, input);

    return branch;
}
