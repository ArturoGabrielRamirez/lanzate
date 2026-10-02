'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { resolveBatchHoldSchema } from '@/features/product-expiry/schemas';
import type { ResolveBatchHoldInput } from '@/features/product-expiry/schemas';
import { resolveBatchHoldService } from '@/features/product-expiry/services/resolve-batch-hold.service';
import { getStoreAccessContextData } from '@/features/stores/data/get-store-access-context.data';

export async function resolveBatchHoldAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await getStoreAccessContextData(subdomain, dbUser.id);

    if (!accessContext) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.UNAUTHORIZED);
    }

    const validatedData = await resolveBatchHoldSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as ResolveBatchHoldInput;

    const isOwnerOrAdmin = accessContext.isOwner;

    await resolveBatchHoldService({
      batchId: validatedData.batchId,
      storeId: accessContext.store.id,
      isOwnerOrAdmin,
      creditedQuantity: validatedData.creditedQuantity ?? null,
    });

    revalidatePath(`/stores/${subdomain}/operations/expiry`);
    revalidatePath(`/stores/${subdomain}/products`);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_HOLD_RESOLVED, {});
  });
}
