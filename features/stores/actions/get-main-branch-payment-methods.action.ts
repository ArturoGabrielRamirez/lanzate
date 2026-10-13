'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { getMainBranchPaymentMethodsData } from '@/features/stores/data/get-main-branch-payment-methods.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

export async function getMainBranchPaymentMethodsAction(storeId: string) {
    return actionWrapper<BranchPaymentMethodRow[]>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        const methods = await getMainBranchPaymentMethodsData(storeId);

        return formatSuccess(BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED, methods);
    });
}
