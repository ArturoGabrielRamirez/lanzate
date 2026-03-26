'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getBranchTopProductsService } from '@/features/stores/services/get-branch-top-products.service';
import type { BranchTopProductItem, GetBranchTopProductsInput } from '@/features/stores/types/branch-detail.types';

/**
 * Get Branch Top Products Action
 *
 * Returns the top N products in a branch ordered by total stock descending.
 */
export async function getBranchTopProductsAction(input: GetBranchTopProductsInput) {
    return actionWrapper<BranchTopProductItem[]>(async () => {
        await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const data = await getBranchTopProductsService(input);
        return formatSuccess(BRANCH_SUCCESS_MESSAGES.TOP_PRODUCTS_FETCHED, data);
    });
}
