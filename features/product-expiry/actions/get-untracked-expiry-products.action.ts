'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { getProductsWithoutExpiryTrackingService } from '@/features/product-expiry/services/get-products-without-expiry-tracking.service';
import { requireExpiryViewAccessService } from '@/features/product-expiry/services/require-expiry-view-access.service';

/** The products that do not track expiry yet, filtered by name, for the "Sin seguimiento" panel. */
export async function getUntrackedExpiryProductsAction(subdomain: string, search?: string) {
  return actionWrapper(async () => {
    const { storeId } = await requireExpiryViewAccessService(subdomain);

    const products = await getProductsWithoutExpiryTrackingService(storeId, search);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.UNTRACKED_PRODUCTS_FETCHED, products);
  });
}
