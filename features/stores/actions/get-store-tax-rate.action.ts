'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES, STORE_SUCCESS_MESSAGES } from '@/features/stores/constants';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';

export async function getStoreTaxRateAction(storeId: string) {
    return actionWrapper<number>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        return formatSuccess(STORE_SUCCESS_MESSAGES.FOUND, ownedStore.taxRate.toNumber());
    });
}
