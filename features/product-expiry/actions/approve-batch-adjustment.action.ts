'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { approveBatchAdjustmentSchema } from '@/features/product-expiry/schemas';
import type { ApproveBatchAdjustmentInput } from '@/features/product-expiry/schemas';
import { approveBatchAdjustmentService } from '@/features/product-expiry/services/approve-batch-adjustment.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function approveBatchAdjustmentAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id);

    const validatedData = await approveBatchAdjustmentSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as ApproveBatchAdjustmentInput;

    const isOwnerOrAdmin = accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments;

    const adjustment = await approveBatchAdjustmentService({
      adjustmentId: validatedData.adjustmentId,
      approvedById: dbUser.id,
      isOwnerOrAdmin,
      storeId: accessContext.store.id,
      newExpiryDate: validatedData.newExpiryDate ?? null,
      newQuantity: validatedData.newQuantity ?? null,
    });

    revalidatePath(`/stores/${subdomain}/operations/expiry`);
    revalidatePath(`/stores/${subdomain}/products`);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_ADJUSTMENT_APPROVED, {
      ...adjustment,
      createdAt: adjustment.createdAt.toISOString(),
      approvedAt: adjustment.approvedAt?.toISOString() ?? null,
      costAmount: adjustment.costAmount?.toNumber() ?? null,
    });
  });
}
