'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { normalizePageSize } from '@/features/global/utils/normalize-page-size';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getProductsWithoutExpiryTrackingService } from '@/features/product-expiry/services/get-products-without-expiry-tracking.service';
import { requireExpiryViewAccessService } from '@/features/product-expiry/services/require-expiry-view-access.service';

/**
 * One page of the products that do not track expiry yet, filtered by name, for the "Sin
 * seguimiento" list (paged in the query; the total counts with the same search).
 */
export async function getUntrackedExpiryProductsAction(
  subdomain: string,
  search: string | undefined,
  page: number,
  pageSize: number,
) {
  return actionWrapper(async () => {
    const { storeId } = await requireExpiryViewAccessService(subdomain);

    const result = await getProductsWithoutExpiryTrackingService(storeId, search, page, normalizePageSize(pageSize));

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.UNTRACKED_PRODUCTS_FETCHED, result);
  });
}
