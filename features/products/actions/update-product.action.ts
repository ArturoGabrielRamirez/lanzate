'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { PRODUCT_DIFF_FIELDS, VARIANT_DIFF_FIELDS } from '@/features/global/constants/activity-diff-fields.constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getChangedFields, getChangedVariantFields, toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';
import { PRODUCT_ERROR_MESSAGES, PRODUCT_SUCCESS_MESSAGES } from '@/features/products/constants';
import { getProductStoreIdData } from '@/features/products/data';
import { getProductDiffSnapshotData } from '@/features/products/data/get-product-diff-snapshot.data';
import { getProductVariantsDiffSnapshotData } from '@/features/products/data/get-product-variants-diff-snapshot.data';
import {
  productBasicInfoSchema,
  productMediaSchema,
  productVariantSchema,
} from '@/features/products/schemas';
import { updateProductService } from '@/features/products/services';
import type {
  UpdateFullProductInput,
  ProductWithAllRelations,
} from '@/features/products/types/product.types';
import { revalidateStorefront } from '@/features/storefront/services/revalidate-storefront.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Update Product Server Action
 *
 * Updates an existing product with all related data.
 *
 * Flow:
 * 1. Authenticate user via Supabase
 * 2. Fetch database user record by Supabase ID
 * 3. Validate input data with Yup schemas (basicInfo, media, variants)
 * 4. Call updateProductService to persist changes
 * 5. Revalidate product list and detail paths
 * 6. Return updated product
 *
 * @param productId - The product ID to update
 * @param input - Product update input (basicInfo?, attributes?, variants?, images?, etc.)
 * @returns ServerResponse with updated product or error
 *
 * @example
 * ```tsx
 * const result = await updateProductAction('prod-id', {
 *   basicInfo: { name: 'Updated Name', price: 19.99 }
 * });
 * if (!result.hasError) {
 *   console.log('Updated:', result.payload.name);
 * }
 * ```
 */
export async function updateProductAction(
  productId: string,
  input: UpdateFullProductInput
) {
  return actionWrapper<ProductWithAllRelations>(async () => {
    const { dbUser } = await requireAuth(PRODUCT_ERROR_MESSAGES.NOT_AUTHENTICATED);

    const storeId = await getProductStoreIdData(productId);
    if (!storeId) throw new Error(PRODUCT_ERROR_MESSAGES.NOT_FOUND);
    await requireStoreAccessForAction(storeId, dbUser.id, 'can_update_products');

    if (input.basicInfo) {
      const partialSchema = productBasicInfoSchema.partial();
      await partialSchema.validate(input.basicInfo, { abortEarly: false });
    }

    if (input.images && input.images.length > 0) {
      await productMediaSchema.validate({ images: input.images }, { abortEarly: false });
    }

    if (input.variants && input.variants.length > 0) {
      for (const variant of input.variants) {
        await productVariantSchema.validate(variant, { abortEarly: false });
      }
    }

    const before = await getProductDiffSnapshotData(productId);
    const beforeVariants = input.variants ? await getProductVariantsDiffSnapshotData(productId) : [];
    const product = await updateProductService(productId, input, dbUser.id);
    const changed = [
      ...new Set([
        ...getChangedFields(before, input.basicInfo, PRODUCT_DIFF_FIELDS),
        ...(input.variants ? getChangedVariantFields(beforeVariants, input.variants, VARIANT_DIFF_FIELDS) : []),
      ]),
    ];

    fireLog({
      userId: dbUser.id,
      storeId: product.storeId,
      action: ACTIVITY_ACTIONS.PRODUCT_UPDATED,
      entityType: ENTITY_TYPES.PRODUCT,
      entityId: product.id,
      detail: toFieldsChangedDetail(changed),
    });

    revalidatePath('/[locale]/(private)/stores/[subdomain]/products', 'page');
    // A route pattern, not a path: mixing `[subdomain]` with the literal id matched no page, so the
    // product detail kept showing the old data after a save
    revalidatePath('/[locale]/(private)/stores/[subdomain]/products/[productId]', 'page');
    await revalidateStorefront({ storeId });

    return formatSuccess(PRODUCT_SUCCESS_MESSAGES.UPDATE, product);
  });
}
