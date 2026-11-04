'use server';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { countPendingBatchAdjustmentsService } from '@/features/product-expiry/services/count-pending-batch-adjustments.service';
import { requireExpiryViewAccessService } from '@/features/product-expiry/services/require-expiry-view-access.service';

/**
 * How many reports of the store wait for approval. Same gate as the expiry pages (see
 * `requireExpiryViewAccessService`).
 */
export async function getPendingBatchAdjustmentsCountAction(subdomain: string) {
  return actionWrapper(async () => {
    const { storeId } = await requireExpiryViewAccessService(subdomain);

    const count = await countPendingBatchAdjustmentsService(storeId);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.PENDING_COUNT_FETCHED, count);
  });
}
