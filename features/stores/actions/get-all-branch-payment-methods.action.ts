'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { getBranchPaymentMethodsData } from '@/features/stores/data/get-branch-payment-methods.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

export async function getAllBranchPaymentMethodsAction(
    branchId: string,
    storeId: string
) {
    return actionWrapper<BranchPaymentMethodRow[]>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        const methods = await getBranchPaymentMethodsData(branchId, false);

        return formatSuccess(BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED, methods);
    });
}
