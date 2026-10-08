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
    createStoreThemeData,
    getOwnedStoreBySubdomainData,
} from '@/features/stores/data';
import type { CreateStoreThemeInput } from '@/features/stores/data';

import type { StoreTheme } from '@prisma/client';

export async function createStoreThemeAction(
    subdomain: string,
    input: CreateStoreThemeInput
) {
    return actionWrapper<StoreTheme>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const store = await getOwnedStoreBySubdomainData(subdomain, dbUser.id);
        if (!store) throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);

        const theme = await createStoreThemeData(store.id, input);

        revalidatePath(`/stores/${subdomain}/settings/appearance`);

        return formatSuccess(STORE_THEME_SUCCESS_MESSAGES.CREATED, theme);
    });
}
