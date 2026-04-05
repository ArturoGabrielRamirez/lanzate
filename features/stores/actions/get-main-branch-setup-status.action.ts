'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_ERROR_MESSAGES,
    BRANCH_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { getMainBranchSetupStatusData } from '@/features/stores/data/get-main-branch-setup-status.data';
import { getOwnedStoreByIdData } from '@/features/stores/data';
import type { MainBranchSetupStatus } from '@/features/stores/types/branch-setup.types';

/**
 * Get Main Branch Setup Status Server Action
 *
 * Fetches the setup completion status for the main branch of a store.
 * Returns boolean flags indicating whether address, opening hours, and
 * contact information have been configured.
 *
 * Verifies store ownership before returning data.
 *
 * @param storeId - The store ID to check setup status for
 * @returns ServerResponse with MainBranchSetupStatus or error
 */
export async function getMainBranchSetupStatusAction(storeId: string) {
    return actionWrapper<MainBranchSetupStatus>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const status = await getMainBranchSetupStatusData(storeId);
        if (!status) {
            throw new Error(BRANCH_ERROR_MESSAGES.SETUP_NOT_FOUND);
        }

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.SETUP_STATUS_FETCHED, status);
    });
}
