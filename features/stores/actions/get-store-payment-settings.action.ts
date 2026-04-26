'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData } from '@/features/stores/data';
import { getBranchesWithPaymentMethodsData } from '@/features/stores/data/get-branches-with-payment-methods.data';
import type { BranchWithPaymentMethods } from '@/features/stores/types/branch-payment-methods.types';

export async function getStorePaymentSettingsAction(storeId: string) {
    return actionWrapper<BranchWithPaymentMethods[]>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const branches = await getBranchesWithPaymentMethodsData(storeId);

        return formatSuccess('stores.success.branchesFetched', branches);
    });
}
