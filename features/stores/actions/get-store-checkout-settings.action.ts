'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    CHECKOUT_SETTINGS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types';

export async function getStoreCheckoutSettingsAction(storeId: string) {
    return actionWrapper<CheckoutSettingsRow>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const settings = await getCheckoutSettingsData(storeId);

        return formatSuccess(CHECKOUT_SETTINGS_SUCCESS_MESSAGES.FETCHED, settings);
    });
}
