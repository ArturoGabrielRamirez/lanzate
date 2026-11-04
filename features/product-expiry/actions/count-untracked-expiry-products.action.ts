'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { countProductsWithoutExpiryTrackingService } from '@/features/product-expiry/services/count-products-without-expiry-tracking.service';
import { requireExpiryViewAccessService } from '@/features/product-expiry/services/require-expiry-view-access.service';

/** How many products do not track expiry yet, for the counter of the "Sin seguimiento" panel. */
export async function countUntrackedExpiryProductsAction(subdomain: string) {
  return actionWrapper(async () => {
    const { storeId } = await requireExpiryViewAccessService(subdomain);

    const count = await countProductsWithoutExpiryTrackingService(storeId);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.UNTRACKED_COUNT_FETCHED, count);
  });
}
