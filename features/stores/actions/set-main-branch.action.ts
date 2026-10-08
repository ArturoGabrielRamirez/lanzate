'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { setMainBranchService } from '@/features/stores/services/set-main-branch.service';

/**
 * Set Main Branch Server Action
 *
 * Promotes a branch to "main", atomically demoting the previous one.
 * This is the only supported way to change which branch is main —
 * editing a branch never touches isMain (see updateBranchAction).
 */
export async function setMainBranchAction(branchId: string, storeId: string) {
    return actionWrapper<void>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        await setMainBranchService(branchId, storeId);

        fireLog({
            userId: dbUser.id,
            storeId,
            action: ACTIVITY_ACTIONS.BRANCH_UPDATED,
            entityType: ENTITY_TYPES.BRANCH,
            entityId: branchId,
        });

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.MAIN_SET, undefined);
    });
}
