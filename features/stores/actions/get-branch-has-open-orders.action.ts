'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_ERROR_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getBranchWithStoreData } from '@/features/stores/data/get-branch-with-store.data';
import { hasOpenOrdersAtBranchData } from '@/features/stores/data/has-open-orders-at-branch.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Branch Has Open Orders Action
 *
 * Lets the delete flow proactively block archiving a branch that still has
 * orders in progress, before the user goes through the confirm/stock steps.
 * The real enforcement lives in deleteBranchService/transferMainAndDeleteBranchService —
 * this is only for the UI to pre-empt the error.
 *
 * @param branchId - The branch to check
 * @param storeId - The owning store. Required to verify the caller has
 * access to the store that owns branchId before revealing whether it has
 * orders in progress — same IDOR class as getBranchStockSummaryAction
 * (docs/inventory-branch-archive.md hallazgo 1).
 */
export async function getBranchHasOpenOrdersAction(branchId: string, storeId: string) {
    return actionWrapper<boolean>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id);

        const branch = await getBranchWithStoreData(branchId);
        if (!branch || branch.storeId !== storeId) {
            throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        }

        const hasOpenOrders = await hasOpenOrdersAtBranchData(branchId);
        return formatSuccess('success.branch.fetched', hasOpenOrders);
    });
}
