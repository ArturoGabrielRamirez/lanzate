'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductForEditData } from '@/features/products/data/get-product-for-edit.data';
import { checkProductOwnershipData } from '@/features/products/data/product-queries.data';
import type { ProductForEdit } from '@/features/products/types/edit-product-form.types';

/**
 * Get Product For Edit Server Action
 *
 * Fetches a product with full relations (including variant attributeValues)
 * for populating the edit form. Verifies ownership before returning data.
 *
 * @param productId - The product ID to fetch
 * @param storeId - The store ID to verify ownership
 * @returns ServerResponse with ProductForEdit or error
 */
export async function getProductForEditAction(productId: string, storeId: string) {
  return actionWrapper<ProductForEdit>(async () => {
    await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const isOwner = await checkProductOwnershipData(productId, storeId);
    if (!isOwner) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    const product = await getProductForEditData(productId);
    if (!product) {
      throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    }

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, product);
  });
}
