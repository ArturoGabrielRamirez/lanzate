'use server';

import { revalidatePath } from 'next/cache';
import { ValidationError } from 'yup';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import {
    CHECKOUT_SETTINGS_ERROR_MESSAGES,
    CHECKOUT_SETTINGS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { updateOrderLimitsCheckoutSettingsData } from '@/features/stores/data/update-order-limits-checkout-settings.data';
import type { UpdateOrderLimitsCheckoutSettingsInput } from '@/features/stores/types/checkout-settings.types';

/**
 * Update Store Order Limits Checkout Settings Action
 *
 * Saves the minimum order amount (POS and online) and/or the maximum order
 * amount (online only). Only the fields sent change. The pair is checked
 * together against what is saved (sales-bajo-checkout-unused-settings.md, M6):
 * amounts between 0 and the largest total an order can hold, and the maximum
 * strictly above the minimum. A rejected value returns its translated key.
 */
export async function updateStoreOrderLimitsCheckoutSettingsAction(input: UpdateOrderLimitsCheckoutSettingsInput) {
    return actionWrapper(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(input.storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(CHECKOUT_SETTINGS_ERROR_MESSAGES.UPDATE_FAILED);
        }

        // Creates the settings row the first time, so the locked update below has one
        await getCheckoutSettingsData(input.storeId);

        let settings;
        try {
            settings = await updateOrderLimitsCheckoutSettingsData({
                storeId: input.storeId,
                ...(input.minimumOrderAmount !== undefined ? { minimumOrderAmount: input.minimumOrderAmount } : {}),
                ...(input.maximumOrderAmount !== undefined ? { maximumOrderAmount: input.maximumOrderAmount } : {}),
            });
        } catch (error) {
            if (error instanceof ValidationError) return formatError(error.message);
            throw error;
        }

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(CHECKOUT_SETTINGS_SUCCESS_MESSAGES.UPDATED, settings);
    });
}
