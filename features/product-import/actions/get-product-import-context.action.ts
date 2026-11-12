'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_IMPORT_SUCCESS_MESSAGES } from '@/features/product-import/constants/messages';
import { getProductImportContextService } from '@/features/product-import/services/get-product-import-context.service';
import type { ProductImportContext } from '@/features/product-import/types/product-import.types';
import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Product Import Context Server Action
 *
 * Gives the import preview what it needs to judge a file: the store's existing SKUs, slugs and names
 * (to skip, rename and warn) and how many more products the plan allows (to warn before importing).
 */
export async function getProductImportContextAction(storeId: string) {
  return actionWrapper<ProductImportContext>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
    const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_create_products');

    const canActivate = accessContext.isOwner || accessContext.permissions?.can_update_products === true;
    const context = await getProductImportContextService(storeId, accessContext.store.ownerId, canActivate);
    return formatSuccess(PRODUCT_IMPORT_SUCCESS_MESSAGES.CONTEXT, context);
  });
}
