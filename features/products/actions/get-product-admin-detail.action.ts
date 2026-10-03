'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductAdminDetailService } from '@/features/products/services/get-product-admin-detail.service';
import type { AdminProductDetail } from '@/features/products/types/product-detail.types';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services/require-store-access.service';

/**
 * Get Product Admin Detail Server Action
 *
 * Fetches the full product detail for the admin view.
 * Verifies authentication and store ownership before delegating to the service.
 *
 * Flow:
 * 1. requireAuth → get authenticated dbUser
 * 2. getProductAdminDetailService → verify store ownership + fetch product
 * 3. Return product with all admin-enriched relations
 *
 * @param productId - The product ID to retrieve
 * @param subdomain - The store subdomain (used for ownership verification)
 * @returns ServerResponse with AdminProductDetail or error
 */
export async function getProductAdminDetailAction(productId: string, subdomain: string) {
  return actionWrapper<AdminProductDetail>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_update_products');

    const product = await getProductAdminDetailService(productId, accessContext.store.id);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, product);
  });
}
