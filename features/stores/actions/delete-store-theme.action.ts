'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    STORE_ERROR_MESSAGES,
    STORE_THEME_ERROR_MESSAGES,
    STORE_THEME_SUCCESS_MESSAGES,
} from '@/features/stores/constants';
import {
    deleteStoreThemeData,
    getOwnedStoreBySubdomainData,
    getStoreThemesData,
} from '@/features/stores/data';

export async function deleteStoreThemeAction(subdomain: string, themeId: string) {
    return actionWrapper<{ id: string }>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
        if (!store) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

        const themes = await getStoreThemesData(store.id);
        const ownedTheme = themes.find((t) => t.id === themeId);
        if (!ownedTheme) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

        if (ownedTheme.isActive) {
            throw new Error(STORE_THEME_ERROR_MESSAGES.CANNOT_DELETE_ACTIVE);
        }

        await deleteStoreThemeData(themeId);

        revalidatePath(`/stores/${subdomain}/settings/appearance`);

        return formatSuccess(STORE_THEME_SUCCESS_MESSAGES.DELETED, { id: themeId });
    });
}
