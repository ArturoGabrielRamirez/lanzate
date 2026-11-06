'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_EXPIRY_ERROR_MESSAGES, PRODUCT_EXPIRY_SUCCESS_MESSAGES } from '@/features/product-expiry/constants/messages';
import { createBatchSchema } from '@/features/product-expiry/schemas';
import type { CreateBatchInput } from '@/features/product-expiry/schemas';
import { createBatchService } from '@/features/product-expiry/services/create-batch.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForActionBySubdomain } from '@/features/stores/services';

export async function createBatchAction(
  subdomain: string,
  input: Record<string, unknown>,
) {
  return actionWrapper(async () => {
    const { dbUser } = await requireAuth();

    const accessContext = await requireStoreAccessForActionBySubdomain(subdomain, dbUser.id, 'can_manage_stock');

    // Freezes new stock batches while there's a pending account deletion —
    // yours or the store owner's — an employee with can_manage_stock can
    // trigger this, same risk as create-product/create-branch
    // (docs/account-store-branch-lifecycle.md §7, #35).
    if (await isStoreOwnerPendingDeletionData(accessContext.store.id, dbUser.id)) {
      throw new Error(PRODUCT_EXPIRY_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const validatedData = await createBatchSchema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
    }) as CreateBatchInput;

    const batch = await createBatchService({
      storeId: accessContext.store.id,
      productId: validatedData.productId,
      variantId: validatedData.variantId ?? null,
      branchId: validatedData.branchId,
      batchCode: validatedData.batchCode ?? null,
      quantity: validatedData.quantity,
      expiryDate: new Date(validatedData.expiryDate),
      receivedAt: new Date(validatedData.receivedAt),
      createdByUserId: dbUser.id,
    });

    revalidatePath(`/stores/${subdomain}/products/expiry`);
    revalidatePath(`/stores/${subdomain}/products`);
    revalidatePath(`/stores/${subdomain}/products/${validatedData.productId}`);

    return formatSuccess(PRODUCT_EXPIRY_SUCCESS_MESSAGES.BATCH_CREATED, {
      ...batch,
      expiryDate: batch.expiryDate.toISOString(),
      receivedAt: batch.receivedAt.toISOString(),
      createdAt: batch.createdAt.toISOString(),
      updatedAt: batch.updatedAt.toISOString(),
    });
  });
}
