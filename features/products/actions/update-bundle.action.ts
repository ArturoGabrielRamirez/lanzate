'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { updateBundleSchema } from '@/features/products/schemas';
import { updateBundleService } from '@/features/products/services';
import type { UpdateBundleInput } from '@/features/products/types';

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
    const { authUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await updateBundleSchema.validate(input, { abortEarly: false });

    const result = await updateBundleService(input, authUser.id);

    try {
      void insertActivityLog({
        userId: authUser.id,
        storeId: result.storeId,
        action: ACTIVITY_ACTIONS.BUNDLE_UPDATED,
        entityType: ENTITY_TYPES.BUNDLE,
        entityId: result.id,
      });
    } catch (e) {
      console.error('[updateBundleAction] Log error:', e);
    }

    revalidatePath('/[locale]/dashboard/[storeSlug]/bundles');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.BUNDLE_UPDATED, result);
  });
}
