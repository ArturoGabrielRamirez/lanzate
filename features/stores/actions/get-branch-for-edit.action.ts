'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  BRANCH_ERROR_MESSAGES,
  BRANCH_SUCCESS_MESSAGES,
  STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { getBranchForEditData } from '@/features/stores/data/get-branch-for-edit.data';
import { verifyStoreAccessByIdData } from '@/features/stores/data/verify-store-access-by-id.data';
import type { BranchForEdit } from '@/features/stores/types/edit-branch-form.types';

/**
 * Get Branch For Edit Server Action
 *
 * Fetches a branch record with all editable fields for populating
 * the edit form. Verifies store ownership before returning data.
 *
 * @param branchId - The branch ID to fetch
 * @param storeId - The store ID to verify ownership
 * @returns ServerResponse with BranchForEdit or error
 */
export async function getBranchForEditAction(branchId: string, storeId: string) {
    return actionWrapper<BranchForEdit>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const access = await verifyStoreAccessByIdData(storeId, dbUser.id, 'can_manage_branches');
        if (!access) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const branch = await getBranchForEditData(branchId);
        if (!branch) {
            throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        }

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.FETCHED, branch as BranchForEdit);
    });
}
