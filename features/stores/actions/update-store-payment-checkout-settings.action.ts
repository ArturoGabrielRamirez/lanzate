'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    CHECKOUT_SETTINGS_ERROR_MESSAGES,
    CHECKOUT_SETTINGS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getCheckoutSettingsData } from '@/features/stores/data/get-checkout-settings.data';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { upsertCheckoutSettingsData } from '@/features/stores/data/upsert-checkout-settings.data';
import type { UpdatePaymentCheckoutSettingsInput } from '@/features/stores/types/checkout-settings.types';

export async function updateStorePaymentCheckoutSettingsAction(input: UpdatePaymentCheckoutSettingsInput) {
    return actionWrapper(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(input.storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(CHECKOUT_SETTINGS_ERROR_MESSAGES.UPDATE_FAILED);
        }

        const currentSettings = await getCheckoutSettingsData(input.storeId);

        const settings = await upsertCheckoutSettingsData({
            storeId: input.storeId,
            multiplePaymentsEnabled: input.multiplePaymentsEnabled,
            perBranchPaymentMethods: input.perBranchPaymentMethods,
            payLaterEnabled: input.payLaterEnabled,
            reservationsEnabled: input.reservationsEnabled,
            fiadoEnabled: input.fiadoEnabled,
            minimumOrderAmount: currentSettings.minimumOrderAmount,
            shippingFlatRate: currentSettings.shippingFlatRate,
            shippingFreeAbove: currentSettings.shippingFreeAbove,
        });

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(CHECKOUT_SETTINGS_SUCCESS_MESSAGES.UPDATED, settings);
    });
}
