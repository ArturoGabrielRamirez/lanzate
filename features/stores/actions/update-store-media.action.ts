'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  STORE_ERROR_MESSAGES,
  STORE_SUCCESS_MESSAGES,
  STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getOwnedStoreByIdData, updateStoreMediaData } from '@/features/stores/data';
import type { UpdateStoreMediaInput } from '@/features/stores/data';

import type { Store } from '@prisma/client';

type SerializedStore = Omit<Store, 'taxRate'> & { taxRate: number };

/**
 * Update Store Media Server Action
 *
 * Updates the logo and/or cover image of a store owned by the authenticated user.
 *
 * Flow:
 * 1. Authenticate user via requireAuth
 * 2. Verify store ownership via getOwnedStoreByIdData
 * 3. Persist image URL changes via updateStoreMediaData
 * 4. Revalidate store dashboard path
 * 5. Return updated store
 *
 * @param storeId - The ID of the store to update
 * @param input - Object containing logoUrl and/or coverImage to update
 * @returns ServerResponse with updated store or error
 */
export async function updateStoreMediaAction(
  storeId: string,
  input: UpdateStoreMediaInput
) {
  return actionWrapper<SerializedStore>(async () => {
    const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const store = await getOwnedStoreByIdData(storeId, dbUser.id);

    if (!store) {
      throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
    }

    const updatedStore = await updateStoreMediaData(storeId, input);

    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

    return formatSuccess(STORE_SUCCESS_MESSAGES.MEDIA_UPDATED, {
      ...updatedStore,
      taxRate: updatedStore.taxRate.toNumber(),
    });
  });
}
