'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { bundleSchema } from '@/features/products/schemas/product.schema';
import { createBundleService } from '@/features/products/services/create-bundle.service';
import type { CreateBundleInput } from '@/features/products/types/product.types';

import type { ProductBundle } from '@prisma/client';

/**
 * Create Bundle Server Action
 *
 * Creates a new product bundle for a store.
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Validate input with bundleSchema
 * 3. Call createBundleService to persist the bundle
 * 4. Revalidate bundle pages
 * 5. Return the created bundle
 *
 * @param input - Bundle creation input (name, description, price, items)
 * @returns ServerResponse with created bundle or error
 *
 * @example
 * ```tsx
 * const result = await createBundleAction({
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
    const { authUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    await bundleSchema.validate(input, { abortEarly: false });

    const result = await createBundleService(input, authUser.id);

    try {
      void insertActivityLog({
        userId: authUser.id,
        storeId: result.storeId,
        action: ACTIVITY_ACTIONS.BUNDLE_CREATED,
        entityType: ENTITY_TYPES.BUNDLE,
        entityId: result.id,
      });
    } catch (e) {
      console.error('[createBundleAction] Log error:', e);
    }

    revalidatePath('/[locale]/dashboard/[storeSlug]/bundles');

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.BUNDLE_CREATED, result);
  });
}
