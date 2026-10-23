'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_STATUS_ACTIVE, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductFacetsService } from '@/features/products/services/get-product-facets.service';
import type { GetProductFacetsParams, ProductFacetGroup } from '@/features/products/types/facet.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Product Facets Server Action
 *
 * Computes the storefront's attribute-filter sidebar facets. Dual-use like
 * getProductsAction (same policy, same reasoning): only `status: 'ACTIVE'`
 * requests skip the access check — the public storefront case.
 *
 * Kept as its own action (not bundled into getProductsAction's response) so
 * the ~7 other callers of getProductsAction never pay for facet
 * aggregation they don't use.
 */
export async function getProductFacetsAction(params: GetProductFacetsParams) {
  return actionWrapper<ProductFacetGroup[]>(async () => {
    if (params.status !== PRODUCT_STATUS_ACTIVE) {
      const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
      await requireStoreAccessForAction(params.storeId, dbUser.id);
    }

    const result = await getProductFacetsService(params);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, result);
  });
}
