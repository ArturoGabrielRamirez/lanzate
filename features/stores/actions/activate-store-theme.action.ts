'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    STORE_ERROR_MESSAGES,
    STORE_THEME_SUCCESS_MESSAGES,
} from '@/features/stores/constants';
import {
    activateStoreThemeData,
    getOwnedStoreBySubdomainData,
    getStoreThemesData,
} from '@/features/stores/data';

import type { StoreTheme } from '@prisma/client';

export async function activateStoreThemeAction(subdomain: string, themeId: string) {
    return actionWrapper<StoreTheme>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
        if (!store) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

        const themes = await getStoreThemesData(store.id);
        const ownedTheme = themes.find((t) => t.id === themeId);
        if (!ownedTheme) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

        const activated = await activateStoreThemeData(themeId, store.id);

        // Revalidate the public storefront so the new theme is reflected immediately
        revalidatePath(`/s/${subdomain}`);
        revalidatePath(`/s/${subdomain}/products`);
        revalidatePath(`/stores/${subdomain}/settings/appearance`);

        return formatSuccess(STORE_THEME_SUCCESS_MESSAGES.ACTIVATED, activated);
    });
}
