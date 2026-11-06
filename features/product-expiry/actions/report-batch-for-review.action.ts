'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireNotification } from '@/features/notifications/utils/fire-notification';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { reportBatchSchema } from '@/features/product-expiry/schemas';
import type { ReportBatchInput } from '@/features/product-expiry/schemas';
import { reportBatchForReviewService } from '@/features/product-expiry/services/report-batch-for-review.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function reportBatchForReviewAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    const validatedData = await reportBatchSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as ReportBatchInput;

    const isOwnerOrHasManageStock = true; // already enforced by requireStoreAccessForActionBySubdomain

    const adjustment = await reportBatchForReviewService({
      batchId: validatedData.batchId,
      storeId: accessContext.store.id,
      type: validatedData.type,
      reportedById: dbUser.id,
      reason: validatedData.reason,
      costAmount: validatedData.costAmount ?? null,
      isOwnerOrHasManageStock,
    });

    fireNotification({
      storeId: accessContext.store.id,
      type: 'BATCH_ADJUSTMENT_SUBMITTED',
      payload: {
        adjustmentId: adjustment.id,
        batchId: adjustment.batchId,
        type: adjustment.type,
        reason: adjustment.reason,
      },
      permission: 'can_approve_batch_adjustments',
      excludeUserId: dbUser.id,
    });

    // The whole products area, like reject/withdraw: a pending report can take the lot out of sale
    // (lot-under-review.ts), which changes what the product pages show, not only the expiry page
    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_REPORTED, {
      ...adjustment,
      createdAt: adjustment.createdAt.toISOString(),
      approvedAt: adjustment.approvedAt?.toISOString() ?? null,
      costAmount: adjustment.costAmount?.toNumber() ?? null,
    });
  });
}
