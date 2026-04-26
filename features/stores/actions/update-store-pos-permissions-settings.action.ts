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
import { updatePosPermissionsSettingsData } from '@/features/stores/data/update-pos-permissions-settings.data';
import type { PosPermissionsSettingsRow, UpdatePosPermissionsSettingsInput } from '@/features/stores/types/pos-settings.types';

export async function updateStorePosPermissionsSettingsAction(input: UpdatePosPermissionsSettingsInput) {
    return actionWrapper<PosPermissionsSettingsRow>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(input.storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const settings = await updatePosPermissionsSettingsData(input);

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess('success.posSettings.updated', settings);
    });
}
