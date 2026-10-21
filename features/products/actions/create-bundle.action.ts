'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { fireNotification } from '@/features/notifications/utils/fire-notification';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { bundleSchema } from '@/features/products/schemas/product.schema';
import { createBundleService } from '@/features/products/services/create-bundle.service';
import type { CreateBundleInput } from '@/features/products/types/product.types';
import { isStoreOwnerPendingDeletionData } from '@/features/stores/data/is-store-owner-pending-deletion.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

import type { ProductBundle } from '@prisma/client';

/**
 * Create Bundle Server Action
 *
 * Creates a new product bundle for a store.
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Validate input with bundleSchema
 * 3. Require the caller to belong to input.storeId (owner or employee with
 *    can_create_products) — previously resolved "the user's store" by
 *    comparing Store.id against the caller's own id, which never matched,
 *    so this action never worked for anyone
 *    (docs/account-store-branch-lifecycle.md §7, hallazgo E)
 * 4. Call createBundleService to persist the bundle
 * 5. Revalidate bundle pages
 * 6. Return the created bundle
 *
 * @param input - Bundle creation input (storeId, name, description, price, items)
 * @returns ServerResponse with created bundle or error
 *
 * @example
 * ```tsx
 * const result = await createBundleAction({
 *   storeId: 'store-1',
 *   name: 'Starter Pack',
 *   price: 29.99,
 *   isActive: true,
 *   items: [{ productId: 'prod-1', quantity: 1 }]
 * });
 * if (!result.hasError) {
 *   console.log('Bundle created:', result.payload.id);
 * }
 * ```
 */
export async function createBundleAction(input: CreateBundleInput) {
  return actionWrapper<ProductBundle>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await bundleSchema.validate(input, { abortEarly: false });

    await requireStoreAccessForAction(input.storeId, dbUser.id, 'can_create_products');

    if (await isStoreOwnerPendingDeletionData(input.storeId, dbUser.id)) {
      throw new Error(PRODUCT_ERROR_MESSAGES.OWNER_PENDING_DELETION);
    }

    const result = await createBundleService(input);

    fireLog({
      userId: dbUser.id,
      storeId: result.storeId,
      action: ACTIVITY_ACTIONS.BUNDLE_CREATED,
      entityType: ENTITY_TYPES.BUNDLE,
      entityId: result.id,
    });

    fireNotification({
      storeId: result.storeId,
      type: 'PRODUCT_CREATED',
      payload: { productId: result.id, productName: result.name },
      excludeUserId: dbUser.id,
    });

    revalidatePath('/[locale]/dashboard/[storeSlug]/bundles');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.BUNDLE_CREATED, result);
  });
}
