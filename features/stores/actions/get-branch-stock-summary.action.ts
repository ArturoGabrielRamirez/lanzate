'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getBranchStockSummaryService } from '@/features/stores/services/get-branch-stock-summary.service';
import type { BranchStockSummaryData } from '@/features/stores/types/branch-detail.types';

/**
 * Get Branch Stock Summary Action
 *
 * Returns aggregated stock stats for a given branch:
 * total units, distinct products, low-stock items, out-of-stock items.
 */
export async function getBranchStockSummaryAction(branchId: string) {
    return actionWrapper<BranchStockSummaryData>(async () => {
        await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const data = await getBranchStockSummaryService(branchId);
        return formatSuccess(BRANCH_SUCCESS_MESSAGES.STOCK_SUMMARY_FETCHED, data);
    });
}
