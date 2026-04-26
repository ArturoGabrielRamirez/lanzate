'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    STORE_ERROR_MESSAGES,
    STORE_THEME_SUCCESS_MESSAGES,
} from '@/features/stores/constants';
import { getOwnedStoreBySubdomainData, getStoreThemesData } from '@/features/stores/data';

import type { StoreTheme } from '@prisma/client';

export async function getStoreThemesAction(subdomain: string) {
    return actionWrapper<StoreTheme[]>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
        if (!store) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

        const themes = await getStoreThemesData(store.id);

        return formatSuccess(STORE_THEME_SUCCESS_MESSAGES.FETCHED, themes);
    });
}
