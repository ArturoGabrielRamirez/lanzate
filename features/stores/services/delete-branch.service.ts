import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreBranchesData } from '@/features/stores/data';
import { deleteBranchData } from '@/features/stores/data/delete-branch.data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';

/**
 * Delete Branch Service
 *
 * Business rules:
 * - Verifies store ownership.
 * - Blocks deletion if it's the only branch in the store.
 * - Blocks deletion of a main branch (reassign main first).
 * - VariantInventory records cascade-delete via DB.
 */
export async function deleteBranchService(
    branchId: string,
    storeId: string,
    userId: string
): Promise<void> {
    const access = await verifyStoreAccessByIdData(storeId, userId, 'can_manage_branches');
    if (!access) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

    const branches = await getStoreBranchesData(storeId);
    if (branches.length <= 1) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_LAST);

    const branch = branches.find((b) => b.id === branchId);
    if (!branch) throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
    if (branch.isMain) throw new Error(BRANCH_ERROR_MESSAGES.CANNOT_DELETE_MAIN);

    await deleteBranchData(branchId);
}
