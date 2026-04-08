'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData } from '@/features/stores/data';
import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

/**
 * Get Branch Payment Methods Server Action
 *
 * Fetches all enabled payment method configurations for a specific branch.
 * Verifies store ownership before returning data.
 *
 * @param branchId - The branch ID to fetch payment methods for
 * @param storeId - The store ID for ownership verification
 * @returns ServerResponse with array of BranchPaymentMethodRow or error
 */
export async function getBranchPaymentMethodsAction(
    branchId: string,
    storeId: string
) {
    return actionWrapper<BranchPaymentMethodRow[]>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const methods = await getBranchPaymentMethodsData(branchId);

        return formatSuccess(BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED, methods);
    });
}
