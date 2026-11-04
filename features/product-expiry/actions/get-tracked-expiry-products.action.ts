'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getProductsWithExpiryTrackingService } from '@/features/product-expiry/services/get-products-with-expiry-tracking.service';
import { requireExpiryViewAccessService } from '@/features/product-expiry/services/require-expiry-view-access.service';

/** The products that track expiry, for the expiry page. Same gate as the page (see `requireExpiryViewAccessService`). */
export async function getTrackedExpiryProductsAction(subdomain: string) {
  return actionWrapper(async () => {
    const { storeId } = await requireExpiryViewAccessService(subdomain);

    const products = await getProductsWithExpiryTrackingService(storeId);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.TRACKED_PRODUCTS_FETCHED, products);
  });
}
