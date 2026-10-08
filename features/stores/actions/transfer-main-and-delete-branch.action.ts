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
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { transferMainAndDeleteBranchService } from '@/features/stores/services/transfer-main-and-delete-branch.service';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';

export async function transferMainAndDeleteBranchAction(
    branchId: string,
    newMainBranchId: string,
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

        await transferMainAndDeleteBranchService(
            branchId,
            newMainBranchId,
            storeId,
            dbUser.id,
            validatedStockResolution
        );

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
