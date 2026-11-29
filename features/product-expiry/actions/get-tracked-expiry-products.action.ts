'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getProductsWithExpiryTrackingService } from '@/features/product-expiry/services/get-products-with-expiry-tracking.service';
import { requireExpiryViewAccessService } from '@/features/product-expiry/services/require-expiry-view-access.service';
import type { ExpiryTrackedQuery } from '@/features/product-expiry/types/expiry-list.types';

/**
 * One page of the products that track expiry, for the expiry page: filtered, sorted and paged on
 * the server (`query` comes from `parseExpiryListParams`), with the branch options and the
 * expired / about-to-expire lot counts of the whole list. Same gate as the page (see
 * `requireExpiryViewAccessService`).
 */
export async function getTrackedExpiryProductsAction(subdomain: string, query: ExpiryTrackedQuery) {
  return actionWrapper(async () => {
    const { storeId } = await requireExpiryViewAccessService(subdomain);

    const result = await getProductsWithExpiryTrackingService(storeId, query);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.TRACKED_PRODUCTS_FETCHED, result);
  });
}
