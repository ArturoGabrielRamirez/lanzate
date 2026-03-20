'use server';

import { revalidatePath } from 'next/cache';

import { getUserBySupabaseId } from '@/features/auth/data';
import { getAuthUser } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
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
 * 2. Get authenticated user via getAuthUser
 * 3. Fetch database user record by Supabase ID
 * 4. Delete store via deleteStoreService (handles ownership verification)
 * 5. Fire-and-forget: log STORE_DELETED activity
 * 6. Revalidate affected pages
 * 7. Return success response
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

    const authUser = await getAuthUser();

    if (!authUser) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);
    }

    const dbUser = await getUserBySupabaseId(authUser.id);

    await deleteStoreService(storeId, dbUser.id);

    // Fire-and-forget: log store deletion activity — never block the main response
    try {
      void insertActivityLog({
        userId: dbUser.id,
        storeId: storeId,
        action: ACTIVITY_ACTIONS.STORE_DELETED,
        entityType: ENTITY_TYPES.STORE,
        entityId: storeId,
      });
    } catch (e) {
      console.error('[deleteStoreAction] Log error:', e);
    }

    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH, 'page');
    revalidatePath(STORES_REVALIDATE_PATH, 'page');

    return formatSuccess(STORE_SUCCESS_MESSAGES.DELETED, null);
  });
}
