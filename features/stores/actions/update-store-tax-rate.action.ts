'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    STORE_ERROR_MESSAGES,
    STORE_SUCCESS_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { updateStoreTaxRateData } from '@/features/stores/data/update-store-tax-rate.data';

export async function updateStoreTaxRateAction(storeId: string, taxRate: number) {
    return actionWrapper<number>(async () => {
        if (taxRate < 0 || taxRate > 100) {
            throw new Error('La tasa impositiva debe estar entre 0 y 100');
        }

        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        const updatedTaxRate = await updateStoreTaxRateData(storeId, taxRate);

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(STORE_SUCCESS_MESSAGES.MEDIA_UPDATED, updatedTaxRate);
    });
}
