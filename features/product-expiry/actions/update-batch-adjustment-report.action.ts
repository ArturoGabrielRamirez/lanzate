'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { updateBatchAdjustmentReportSchema } from '@/features/product-expiry/schemas';
import type { UpdateBatchAdjustmentReportInput } from '@/features/product-expiry/schemas';
import { updateBatchAdjustmentReportService } from '@/features/product-expiry/services/update-batch-adjustment-report.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function updateBatchAdjustmentReportAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    const validatedData = await updateBatchAdjustmentReportSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as UpdateBatchAdjustmentReportInput;

    const isOwnerOrHasManageStock = true; // already enforced by requireStoreAccessForActionBySubdomain

    const adjustment = await updateBatchAdjustmentReportService({
      adjustmentId: validatedData.adjustmentId,
      storeId: accessContext.store.id,
      type: validatedData.type,
      reason: validatedData.reason,
      costAmount: validatedData.costAmount ?? null,
      isOwnerOrHasManageStock,
    });

    // The whole products area, like reject/withdraw: a pending report can take the lot out of sale
    // (lot-under-review.ts), which changes what the product pages show, not only the expiry page
    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_UPDATED, {
      ...adjustment,
      createdAt: adjustment.createdAt.toISOString(),
      approvedAt: adjustment.approvedAt?.toISOString() ?? null,
      costAmount: adjustment.costAmount?.toNumber() ?? null,
    });
  });
}
