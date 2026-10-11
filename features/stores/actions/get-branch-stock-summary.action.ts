'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_ERROR_MESSAGES, BRANCH_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getBranchWithStoreData } from '@/features/stores/data/get-branch-with-store.data';
import { getBranchStockSummaryService } from '@/features/stores/services/get-branch-stock-summary.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';

/**
 * Get Branch Stock Summary Action
 *
 * Returns aggregated stock stats for a given branch:
 * total units, distinct products, low-stock items, out-of-stock items.
 *
 * @param branchId - The branch to summarize
 * @param storeId - The owning store. Required so we can verify the caller
 * actually has access to the store that owns branchId before returning its
 * stock numbers — branchId alone is not a secret (it travels in any public
 * storefront page that lists branches for pickup/delivery), so without this
 * check any authenticated user could read another store's stock levels
 * (docs/inventory-branch-archive.md hallazgo 1).
 */
export async function getBranchStockSummaryAction(branchId: string, storeId: string) {
    return actionWrapper<BranchStockSummaryData>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id);

        const branch = await getBranchWithStoreData(branchId);
        if (!branch || branch.storeId !== storeId) {
            throw new Error(BRANCH_ERROR_MESSAGES.NOT_FOUND);
        }

        const data = await getBranchStockSummaryService(branchId);
        return formatSuccess(BRANCH_SUCCESS_MESSAGES.STOCK_SUMMARY_FETCHED, data);
    });
}
