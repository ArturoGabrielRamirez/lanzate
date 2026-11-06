'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { rejectBatchAdjustmentSchema } from '@/features/product-expiry/schemas';
import type { RejectBatchAdjustmentInput } from '@/features/product-expiry/schemas';
import { rejectBatchAdjustmentService } from '@/features/product-expiry/services/reject-batch-adjustment.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

/**
 * "Retirar reporte" (bloque 4): whoever filed a pending lot report takes it
 * back. Same gate as reporting; the service checks it's their own report.
 */
export async function withdrawBatchReportAction(subdomain: string, input: Record<string, unknown>) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();
    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    const validated = (await rejectBatchAdjustmentSchema.validate(input, { abortEarly: false, stripUnknown: true })) as RejectBatchAdjustmentInput;

    const adjustment = await rejectBatchAdjustmentService({
      adjustmentId: validated.adjustmentId,
      storeId: accessContext.store.id,
      userId: dbUser.id,
      mode: 'WITHDRAW',
      isOwnerOrAdmin: accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments,
      reason: validated.reason ?? null,
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'layout');

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_REPORT_WITHDRAWN, { id: adjustment.id });
  });
}
