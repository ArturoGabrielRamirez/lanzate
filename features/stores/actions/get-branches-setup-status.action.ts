'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData } from '@/features/stores/data';
import { getBranchesSetupStatusData } from '@/features/stores/data/get-branches-setup-status.data';
import type { BranchSetupStatus } from '@/features/stores/types/branch-setup.types';

/**
 * Get Branches Setup Status Server Action
 *
 * Fetches the setup completion status for every active branch of a store
 * (main and secondary alike). Returns boolean flags per branch indicating
 * whether address, opening hours, contact info, and payment methods have
 * been configured.
 *
 * Verifies store ownership before returning data.
 *
 * @param storeId - The store ID to check setup status for
 * @returns ServerResponse with BranchSetupStatus[] or error
 */
export async function getBranchesSetupStatusAction(storeId: string) {
    return actionWrapper<BranchSetupStatus[]>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const statuses = await getBranchesSetupStatusData(storeId);

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.SETUP_STATUS_FETCHED, statuses);
    });
}
