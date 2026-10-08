'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getBundleStoreIdData } from '@/features/products/data';
import { updateBundleSchema } from '@/features/products/schemas';
import { updateBundleService } from '@/features/products/services';
import type { UpdateBundleInput } from '@/features/products/types';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

import type { ProductBundle } from '@prisma/client';

/**
 * Update Bundle Server Action
 *
 * Updates an existing product bundle.
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Validate input with updateBundleSchema
 * 3. Call updateBundleService to persist the changes
 * 4. Revalidate bundle pages
 * 5. Return the updated bundle
 *
 * @param input - Bundle update input (id, name, description, price, isActive, items)
 * @returns ServerResponse with updated bundle or error
 *
 * @example
 * ```tsx
 * const result = await updateBundleAction({
 *   id: 'bundle-id',
 *   name: 'Updated Bundle',
 *   price: 39.99,
 *   isActive: true,
 *   items: [{ productId: 'prod-1', quantity: 2 }]
 * });
 * if (!result.hasError) {
 *   console.log('Bundle updated:', result.payload.id);
 * }
 * ```
 */
export async function updateBundleAction(input: UpdateBundleInput) {
  return actionWrapper<ProductBundle>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const storeId = await getBundleStoreIdData(input.id);
    if (!storeId) throw new Error(PRODUCT_ERROR_MESSAGES.BUNDLE_NOT_FOUND);

    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    await updateBundleSchema.validate(input, { abortEarly: false });

    const result = await updateBundleService(input, storeId);

    fireLog({
      userId: dbUser.id,
      storeId: result.storeId,
      action: ACTIVITY_ACTIONS.BUNDLE_UPDATED,
      entityType: ENTITY_TYPES.BUNDLE,
      entityId: result.id,
    });

    revalidatePath('/[locale]/dashboard/[storeSlug]/bundles');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.BUNDLE_UPDATED, result);
  });
}
