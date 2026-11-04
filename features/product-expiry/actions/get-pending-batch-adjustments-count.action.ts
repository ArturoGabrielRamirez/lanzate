'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_ERROR_MESSAGES } from '@/features/product-expiry/constants/messages';
import { countPendingBatchAdjustmentsService } from '@/features/product-expiry/services/count-pending-batch-adjustments.service';
import { getExpiryPermissions } from '@/features/product-expiry/utils/get-expiry-permissions';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

/**
 * How many reports of the store wait for approval. Same gate as the expiry pages: whoever can
 * report (`can_manage_stock`) or approve (`can_approve_batch_adjustments`), and the owner.
 */
export async function getPendingBatchAdjustmentsCountAction(subdomain: string) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);
    const { canReport, canApprove } = getExpiryPermissions(accessContext);

    if (!accessContext || (!canReport && !canApprove)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const count = await countPendingBatchAdjustmentsService(accessContext.store.id);

    return formatSuccess('success.productExpiry.batchAdjustmentsFetched', count);
  });
}
