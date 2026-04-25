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
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { upsertCheckoutSettingsData } from '@/features/stores/data/upsert-checkout-settings.data';
import { updateCheckoutSettingsSchema } from '@/features/stores/schemas/checkout-settings.schema';
import type { CheckoutSettingsRow, UpdateCheckoutSettingsInput } from '@/features/stores/types/checkout-settings.types';

export async function updateStoreCheckoutSettingsAction(input: UpdateCheckoutSettingsInput) {
    return actionWrapper<CheckoutSettingsRow>(async () => {
        const validatedInput = await updateCheckoutSettingsSchema.validate(input, {
            abortEarly: true,
            stripUnknown: true,
        });

        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(validatedInput.storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(CHECKOUT_SETTINGS_ERROR_MESSAGES.UPDATE_FAILED);
        }

        const settings = await upsertCheckoutSettingsData(validatedInput);

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(CHECKOUT_SETTINGS_SUCCESS_MESSAGES.UPDATED, settings);
    });
}
