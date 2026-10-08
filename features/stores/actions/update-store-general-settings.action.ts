'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  STORE_ERROR_MESSAGES,
  STORE_SUCCESS_MESSAGES,
  STORES_REVALIDATE_DASHBOARD_PATH,
  STORES_REVALIDATE_PATH,
} from '@/features/stores/constants';
import { getOwnedStoreByIdData, updateStoreGeneralSettingsData } from '@/features/stores/data';
import type { UpdateGeneralSettingsInput } from '@/features/stores/types/general-settings.types';

export async function updateStoreGeneralSettingsAction(input: UpdateGeneralSettingsInput) {
  return actionWrapper<void>(async () => {
    const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const store = await getOwnedStoreByIdData(input.storeId, dbUser.id);

    if (!store) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    await updateStoreGeneralSettingsData(input.storeId, {
      isEnabled: input.isEnabled,
      storefrontEnabled: input.storefrontEnabled,
    });

    // Fire-and-forget: log store status changes — never block the main response
    if (store.isEnabled !== input.isEnabled || store.storefrontEnabled !== input.storefrontEnabled) {
      fireLog({
        userId: dbUser.id,
        storeId: store.id,
        action: ACTIVITY_ACTIONS.STORE_STATUS_UPDATED,
        entityType: ENTITY_TYPES.STORE,
        entityId: store.id,
      });
    }

    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);
    revalidatePath(STORES_REVALIDATE_PATH);

    return formatSuccess(STORE_SUCCESS_MESSAGES.GENERAL_SETTINGS_UPDATED, undefined);
  });
}
