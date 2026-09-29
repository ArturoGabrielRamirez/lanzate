/**
 * Update Branch Service
 *
 * Business logic for updating an existing branch within a store.
 * - Verifies store access (owner or employee with can_manage_branches) before allowing the update.
 * - Calls the data layer to persist the branch changes.
 *
 * isMain is intentionally stripped from every update: it can never be set
 * through this generic path. Promoting a branch to main always demotes the
 * previous one atomically (see setMainBranchService) — allowing isMain here
 * would let a store end up with zero or two main branches.
 *
 * @param branchId - The ID of the branch to update
 * @param storeId - The store ID to verify access
 * @param input - The fields to update
 * @param userId - The ID of the user performing the update
 * @returns The updated branch record
 * @throws Error if store access check fails
 *
 * @example
 * const branch = await updateBranchService('branch-123', 'store-456', {
 *   name: 'Updated Branch Name',
 * }, 'user-789');
 */
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { updateBranchData } from '@/features/stores/data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';
import type { Branch } from '@/features/stores/types/branch';
import type { UpdateBranchDataInput } from '@/features/stores/types/data';

export async function updateBranchService(
    branchId: string,
    storeId: string,
    input: UpdateBranchDataInput,
    userId: string
): Promise<Branch> {
    const access = await verifyStoreAccessByIdData(storeId, userId, 'can_manage_branches');

    if (!access) {
        throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const { isMain: _isMain, ...safeInput } = input;

    const branch = await updateBranchData(branchId, safeInput);

    return branch;
}
