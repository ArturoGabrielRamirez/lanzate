'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { resolveBatchHoldSchema } from '@/features/product-expiry/schemas';
import type { ResolveBatchHoldInput } from '@/features/product-expiry/schemas';
import { resolveBatchHoldService } from '@/features/product-expiry/services/resolve-batch-hold.service';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function resolveBatchHoldAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    // First-layer gate mirrors the service's isOwnerOrAdmin check below
    // (owner OR can_approve_batch_adjustments) as defense in depth — see
    // docs/inventory-batches-expiry.md, hallazgo 5. requireStoreAccess*
    // always lets the owner through regardless of `requiredPermission`,
    // so this cannot block the owner, and it cannot block an employee who
    // only has can_approve_batch_adjustments (unlike passing
    // 'can_manage_stock' would).
    const accessContext = await requireStoreAccessForActionBySubdomain(
      subdomain,
      dbUser.id,
      'can_approve_batch_adjustments',
    );

    const validatedData = await resolveBatchHoldSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as ResolveBatchHoldInput;

    const isOwnerOrAdmin = accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments;

    await resolveBatchHoldService({
      batchId: validatedData.batchId,
      storeId: accessContext.store.id,
      isOwnerOrAdmin,
      creditedQuantity: validatedData.creditedQuantity ?? null,
      resolvedByUserId: dbUser.id,
    });

    revalidatePath(`/stores/${subdomain}/products/expiry`);
    revalidatePath(`/stores/${subdomain}/products`);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_HOLD_RESOLVED, {});
  });
}
