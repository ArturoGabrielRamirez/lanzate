'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { getPosPermissionsSettingsData } from '@/features/stores/data/get-pos-permissions-settings.data';
import type { PosPermissionsSettingsRow } from '@/features/stores/types/pos-settings.types';

export async function getStorePosPermissionsSettingsAction(storeId: string) {
    return actionWrapper<PosPermissionsSettingsRow>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const settings = await getPosPermissionsSettingsData(storeId);

        return formatSuccess('success.posSettings.fetched', settings);
    });
}
