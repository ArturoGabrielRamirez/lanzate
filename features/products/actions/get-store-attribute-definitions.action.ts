'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getStoreAttributeDefinitionsService } from '@/features/products/services/get-store-attribute-definitions.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

import type { StoreAttributeDefinition } from '@prisma/client';

/**
 * Get Store Attribute Definitions Server Action
 *
 * Lists a store's canonical attribute names (e.g. "Color", "Talle") for the
 * attribute-name autocomplete in the create/edit product form. Merchant-only
 * (not used by the public storefront), so always requires store access.
 */
export async function getStoreAttributeDefinitionsAction(storeId: string) {
  return actionWrapper<Pick<StoreAttributeDefinition, 'id' | 'name' | 'type'>[]>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
    await requireStoreAccessForAction(storeId, dbUser.id);

    const result = await getStoreAttributeDefinitionsService(storeId);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, result);
  });
}
