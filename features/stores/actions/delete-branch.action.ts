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
import { stockResolutionSchema } from '@/features/stores/schemas/branch-stock-resolution.schema';
import { deleteBranchService } from '@/features/stores/services/delete-branch.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';

/**
 * Delete Branch Server Action
 *
 * Archives a branch after verifying ownership and business rules:
 * - Cannot delete the last branch of a store.
 * - Cannot delete a main branch directly (reassign main first).
 * - If the branch has current stock, stockResolution must say what to do with it.
 *
 * @param branchId - The branch to delete
 * @param storeId  - The owning store (used for ownership check and revalidation)
 * @param stockResolution - Required only when the branch has stock > 0
 */
export async function deleteBranchAction(
    branchId: string,
    storeId: string,
    stockResolution?: BranchStockResolutionInput
) {
    return actionWrapper<void>(async () => {
        const validatedStockResolution = stockResolution
            ? ((await stockResolutionSchema.validate(stockResolution, {
                  abortEarly: true,
                  stripUnknown: true,
              })) as BranchStockResolutionInput)
            : undefined;

        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        await deleteBranchService(branchId, storeId, dbUser.id, validatedStockResolution);

        fireLog({
            userId: dbUser.id,
            storeId,
            action: ACTIVITY_ACTIONS.BRANCH_DELETED,
            entityType: ENTITY_TYPES.BRANCH,
            entityId: branchId,
        });

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.DELETED, undefined);
    });
}
