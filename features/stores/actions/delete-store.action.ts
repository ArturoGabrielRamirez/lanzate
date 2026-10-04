'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES, STORE_SUCCESS_MESSAGES, STORES_REVALIDATE_DASHBOARD_PATH, STORES_REVALIDATE_PATH } from '@/features/stores/constants';
import { deleteStoreService } from '@/features/stores/services/delete-store.service';

/**
 * Delete Store Server Action
 *
 * Deletes a store by ID, verifying the authenticated user is the owner.
 * Revalidates dashboard and stores pages after successful deletion.
 *
 * Flow:
 * 1. Validate storeId is provided
 * 2. Authenticate user via requireAuth (gets both authUser and dbUser)
 * 3. Delete store via deleteStoreService (handles ownership verification)
 * 4. Fire-and-forget: log STORE_DELETED activity
 * 5. Revalidate affected pages
 * 6. Return success response
 *
 * @param storeId - The ID of the store to delete
 * @returns ServerResponse with success or error message
 *
 * @example
 * ```tsx
 * const result = await deleteStoreAction(storeId);
 * if (!result.hasError) {
 *   // Store deleted, redirect to dashboard
 *   redirect('/dashboard');
 * }
 * ```
 */
export async function deleteStoreAction(storeId: string) {
  return actionWrapper<null>(async () => {
    if (!storeId || storeId.trim() === '') {
      throw new Error(STORE_ERROR_MESSAGES.STORE_ID_REQUIRED);
    }

    const { dbUser } = await requireAuth();

    const { subdomain } = await deleteStoreService(storeId, dbUser.id);

    // Fire-and-forget: log store deletion activity — never block the main response
    fireLog({
      userId: dbUser.id,
      storeId: storeId,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: storeId,
    });

    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH, 'page');
    revalidatePath(STORES_REVALIDATE_PATH, 'page');

    // Bust the ISR cache for the public storefront — otherwise it keeps
    // serving the deleted store (and its now-gone products) for up to
    // `revalidate` seconds. 'layout' invalidates the whole subtree
    // (root, products list, product detail pages, checkout, my-orders).
    revalidatePath(`/s/${subdomain}`, 'layout');

    return formatSuccess(STORE_SUCCESS_MESSAGES.DELETED, null);
  });
}
