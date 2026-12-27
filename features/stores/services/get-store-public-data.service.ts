/**
 * Get Store Public Data — Service Layer
 *
 * Business logic for retrieving a store's public data.
 * Validates the store exists and is accessible.
 *
 * @param subdomain - The store subdomain to look up
 * @returns StorePublicData (store + theme)
 * @throws Error if store is not found or its storefront is disabled
 */
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { getStorePublicDataData } from '@/features/stores/data';
import type { StorePublicData } from '@/features/stores/types';
import { isStorefrontPublic } from '@/features/stores/utils/is-storefront-public';

export async function getStorePublicDataService(
    subdomain: string
): Promise<StorePublicData> {
    const data = await getStorePublicDataData(subdomain);

    if (!data) {
        throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    // storefrontEnabled === false means the owner hid the public storefront,
    // and deletedAt set means the store has been closed — either way, treat
    // it the same as a non-existent store for anonymous visitors
    if (!isStorefrontPublic(data.store)) {
        throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    return data;
}
