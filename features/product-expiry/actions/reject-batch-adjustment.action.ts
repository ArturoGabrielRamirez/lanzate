'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireNotificationTo } from '@/features/notifications/utils/fire-notification';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { rejectBatchAdjustmentSchema } from '@/features/product-expiry/schemas';
import type { RejectBatchAdjustmentInput } from '@/features/product-expiry/schemas';
import { rejectBatchAdjustmentService } from '@/features/product-expiry/services/reject-batch-adjustment.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

/**
 * "Rechazar" a lot report (bloque 4): an owner or approver closes it without
 * applying it, with a reason. Same gate as approving. Tells the reporter.
 */
export async function rejectBatchAdjustmentAction(subdomain: string, input: Record<string, unknown>) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_approve_batch_adjustments');

    const validated = (await rejectBatchAdjustmentSchema.validate(input, { abortEarly: false, stripUnknown: true })) as RejectBatchAdjustmentInput;

    const adjustment = await rejectBatchAdjustmentService({
      adjustmentId: validated.adjustmentId,
      storeId: accessContext.store.id,
      userId: dbUser.id,
      mode: 'REJECT',
      isOwnerOrAdmin: accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments,
      reason: validated.reason ?? null,
    });

    if (adjustment.reportedById !== dbUser.id) {
      fireNotificationTo(
        adjustment.reportedById,
        'BATCH_ADJUSTMENT_REJECTED',
        {
          storeName: accessContext.store.name,
          adjustmentId: adjustment.id,
          batchId: adjustment.batchId,
          reason: adjustment.rejectionReason ?? '',
          rejectedByName: dbUser.displayName ?? dbUser.username ?? dbUser.email,
        },
        accessContext.store.id,
      );
    }

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_REJECTED, { id: adjustment.id });
  });
}
