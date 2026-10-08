'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_STATUS_ACTIVE, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductsService } from '@/features/products/services/get-products.service';
import type {
  GetProductsFilters,
  PaginatedProducts,
} from '@/features/products/types/product.types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Get Products Server Action
 *
 * Retrieves paginated products for a store with filtering and sorting.
 * Dual-use: called both by the dashboard (any status, needs real access)
 * and by the public storefront (always `status: 'ACTIVE'`, no auth by
 * design — see get-product-by-slug.action.ts for the same policy).
 *
 * Only `status: 'ACTIVE'` requests skip the access check — anything else
 * (no status filter, DRAFT, ARCHIVED) requires the caller to belong to the
 * store. Before this, there was no check at all regardless of status,
 * letting anyone list any store's full catalog including drafts
 * (docs/account-store-branch-lifecycle.md §7, categoría C).
 *
 * Flow:
 * 1. If filters.status isn't the public 'ACTIVE' value, require auth + store access.
 * 2. Call getProductsData with the provided filters.
 * 3. Return paginated products with total count and pagination metadata.
 *
 * @param filters - Filter and pagination parameters (storeId, page, pageSize, search, status, etc.)
 * @returns ServerResponse with paginated products
 *
 * @example
 * ```tsx
 * const result = await getProductsAction({
 *   storeId: 'store-id',
 *   page: 1,
 *   pageSize: 20,
 *   status: 'ACTIVE'
 * });
 * if (!result.hasError && result.payload) {
 *   console.log('Products:', result.payload.data);
 *   console.log('Total:', result.payload.total);
 * }
 * ```
 */
export async function getProductsAction(filters: GetProductsFilters) {
  return actionWrapper<PaginatedProducts>(async () => {
    if (filters.status !== PRODUCT_STATUS_ACTIVE) {
      const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);
      await requireStoreAccessForAction(filters.storeId, dbUser.id);
    }

    const result = await getProductsService(filters);

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.FETCHED, result);
  });
}
