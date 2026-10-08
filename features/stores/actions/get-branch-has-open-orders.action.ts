'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { hasOpenOrdersAtBranchData } from '@/features/stores/data/has-open-orders-at-branch.data';

/**
 * Get Branch Has Open Orders Action
 *
 * Lets the delete flow proactively block archiving a branch that still has
 * orders in progress, before the user goes through the confirm/stock steps.
 * The real enforcement lives in deleteBranchService/transferMainAndDeleteBranchService —
 * this is only for the UI to pre-empt the error.
 */
export async function getBranchHasOpenOrdersAction(branchId: string) {
    return actionWrapper<boolean>(async () => {
        await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const hasOpenOrders = await hasOpenOrdersAtBranchData(branchId);
        return formatSuccess('success.branch.fetched', hasOpenOrders);
    });
}
