'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { getPosCheckoutSettingsData } from '@/features/stores/data/get-pos-checkout-settings.data';
import type { PosCheckoutSettingsRow } from '@/features/stores/types/pos-settings.types';

export async function getStorePosCheckoutSettingsAction(storeId: string) {
    return actionWrapper<PosCheckoutSettingsRow>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const settings = await getPosCheckoutSettingsData(storeId);

        return formatSuccess('success.posSettings.fetched', settings);
    });
}
