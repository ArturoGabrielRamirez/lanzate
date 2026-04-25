'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { upsertAlertSettingsData } from '@/features/stores/data/upsert-alert-settings.data';
import type { AlertSettingsRow, UpdateAlertSettingsInput } from '@/features/stores/types/alert-settings.types';

export async function updateStoreAlertSettingsAction(input: UpdateAlertSettingsInput) {
    return actionWrapper<AlertSettingsRow>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(input.storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const settings = await upsertAlertSettingsData(input);

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess('success.alertSettings.updated', settings);
    });
}
