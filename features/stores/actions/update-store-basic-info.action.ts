'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
  STORE_ERROR_MESSAGES,
  STORE_SUCCESS_MESSAGES,
  STORES_REVALIDATE_DASHBOARD_PATH,
  STORES_REVALIDATE_PATH,
} from '@/features/stores/constants';
import { updateStoreBasicInfoData } from '@/features/stores/data';
import { updateStoreBasicInfoSchema } from '@/features/stores/schemas/update-store-basic-info.schema';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Update Store Basic Info Server Action
 *
 * Changes the name and description of a store. The subdomain cannot be edited
 * (any extra field is dropped by `stripUnknown`). Allowed for the owner and for
 * employees with `can_manage_store`.
 *
 * Flow:
 * 1. Validate input with Yup (name 1-100, description up to 500, optional)
 * 2. Authenticate user via requireAuth
 * 3. Guard: requireStoreAccessForAction with `can_manage_store`
 * 4. Compare with the current values: if nothing changed, return success without writing or logging
 * 5. Write (an empty description is stored as null); a closed store throws CLOSED
 * 6. Fire-and-forget STORE_UPDATED activity log with the changed fields
 * 7. Revalidate the stores layout, the dashboard and the public storefront
 */
export async function updateStoreBasicInfoAction(input: { storeId: string; name: string; description?: string | null }) {
  return actionWrapper<void>(async () => {
    const validated = await updateStoreBasicInfoSchema.validate(
      { storeId: input.storeId, name: input.name, description: input.description ?? undefined },
      { abortEarly: true, stripUnknown: true },
    );

    const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const { store } = await requireStoreAccessForAction(validated.storeId, dbUser.id, 'can_manage_store');

    const name = validated.name;
    const description = validated.description ? validated.description : null;

    const changed: Array<'name' | 'description'> = [];
    if (name !== store.name) changed.push('name');
    if (description !== (store.description ?? null)) changed.push('description');

    if (changed.length === 0) {
      return formatSuccess(STORE_SUCCESS_MESSAGES.BASIC_INFO_UPDATED, undefined);
    }

    await updateStoreBasicInfoData(store.id, { name, description });

    // Fire-and-forget: never block the main response
    fireLog({
      userId: dbUser.id,
      storeId: store.id,
      action: ACTIVITY_ACTIONS.STORE_UPDATED,
      entityType: ENTITY_TYPES.STORE,
      entityId: store.id,
      metadata: { changed },
    });

    // The store header, the "Tus tiendas" list and the page titles live under the stores layout.
    revalidatePath(STORES_REVALIDATE_PATH, 'layout');
    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH, 'page');
    // The public storefront shows the name and the description ('layout' covers the whole subtree).
    revalidatePath(`/s/${store.subdomain}`, 'layout');

    return formatSuccess(STORE_SUCCESS_MESSAGES.BASIC_INFO_UPDATED, undefined);
  });
}
