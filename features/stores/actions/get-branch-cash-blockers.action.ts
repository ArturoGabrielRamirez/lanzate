'use server';

import { requireAuth } from '@/features/auth/utils';
import { getBranchCashBlockersService } from '@/features/cash-registers/services/branch-cash-blockers.service';
import type { BranchCashBlockers } from '@/features/cash-registers/types/cash-registers.types';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_ERROR_MESSAGES, BRANCH_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getBranchWithStoreData } from '@/features/stores/data/get-branch-with-store.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Branch Cash Blockers Action
 *
 * Lets the delete flow tell the user, before the confirm/stock steps, that
 * the branch cannot be archived yet because of its cash registers: an open
 * shift, cash left in a register or a pending supplier payment (cajas spec
 * §4.12, S7). Sibling of getBranchHasOpenOrdersAction, with the same access
 * check — the real enforcement lives in deleteBranchService /
 * transferMainAndDeleteBranchService, this only pre-empts their error.
 *
 * For a store outside the cash-registers release flag it answers "nothing
 * blocks" without reading anything.
 *
 * @param branchId - The branch to check
 * @param storeId - The owning store, verified before revealing anything about the branch
 */
export async function getBranchCashBlockersAction(branchId: string, storeId: string) {
    return actionWrapper<BranchCashBlockers>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        const branch = await getBranchWithStoreData(branchId);
        if (!branch || branch.storeId !== storeId) {
            throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        }

        const blockers = await getBranchCashBlockersService(storeId, branchId);
        return formatSuccess(BRANCH_SUCCESS_MESSAGES.FETCHED, blockers);
    });
}
