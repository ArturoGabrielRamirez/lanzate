'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { deleteProductService } from '@/features/products/services';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Delete Product Server Action
 *
 * Deletes a product and all related data (cascade delete).
 *
 * Flow:
 * 1. Call deleteProductService with productId and storeId for ownership validation
 * 2. Revalidate product list path
 * 3. Return success response
 *
 * @param productId - The product ID to delete
 * @param storeId - The store ID (for ownership validation)
 * @returns ServerResponse with success message or error
 *
 * @example
 * ```tsx
 * const result = await deleteProductAction('prod-id', 'store-id');
 * if (!result.hasError) {
 *   console.log('Product deleted successfully');
 * }
 * ```
 */
export async function deleteProductAction(productId: string, storeId: string) {
  return actionWrapper<{ deleted: boolean }>(async () => {
    const { dbUser } = await requireAuth();

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    if (await isStoreOwnerPendingDeletionData(storeId, dbUser.id)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    await deleteProductService(productId, storeId, dbUser.id);

    fireLog({
      userId: dbUser.id,
      storeId: storeId,
      action: ACTIVITY_ACTIONS.PRODUCT_DELETED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: productId,
    });

    revalidatePath('/[locale]/dashboard/[storeSlug]/products');
    await revalidateStorefront({ storeId });

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.DELETE, { deleted: true });
  });
}
